#include "UpdateChecker.h"

#include <QDesktopServices>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QNetworkAccessManager>
#include <QNetworkReply>
#include <QNetworkRequest>
#include <QRegularExpression>
#include <QSettings>
#include <QUrl>

namespace HotKeyHub {

namespace {

constexpr int kRequestTimeoutMs = 10000;

QStringList manifestNotes(const QJsonValue& value)
{
    QStringList notes;
    if (value.isArray()) {
        const QJsonArray entries = value.toArray();
        for (const QJsonValue& entry : entries) {
            const QString line = entry.toString().trimmed();
            if (!line.isEmpty()) {
                notes.push_back(line);
            }
        }
    } else {
        const QString text = value.toString().trimmed();
        if (!text.isEmpty()) {
            notes.push_back(text);
        }
    }
    return notes;
}

} // namespace

UpdateChecker::UpdateChecker(QString currentVersion, QObject* parent)
    : QObject(parent),
      currentVersion_(std::move(currentVersion)),
      sources_(defaultSources()),
      network_(new QNetworkAccessManager(this))
{
    setObjectName(QStringLiteral("updateChecker"));
    QSettings settings;
    dismissedVersions_ = settings.value(QStringLiteral("updates/dismissedVersions")).toStringList();

    const QString override = qEnvironmentVariable("HOTKEYHUB_UPDATE_BASE").trimmed();
    if (!override.isEmpty()) {
        sources_.prepend(override);
    }
}

QStringList UpdateChecker::defaultSources()
{
    return {
        QStringLiteral("https://hotkeyhub.cekoro.cn/hotkeyhub"),
        QStringLiteral("http://106.55.34.191/hotkeyhub"),
    };
}

QString UpdateChecker::currentVersion() const
{
    return currentVersion_;
}

QStringList UpdateChecker::dismissedVersions() const
{
    return dismissedVersions_;
}

void UpdateChecker::dismissUpdateVersion(const QString& version)
{
    const QString normalized = version.trimmed();
    if (normalized.isEmpty() || dismissedVersions_.contains(normalized)) {
        return;
    }

    dismissedVersions_.push_back(normalized);
    QSettings settings;
    settings.setValue(QStringLiteral("updates/dismissedVersions"), dismissedVersions_);
    settings.sync();
    emit dismissedVersionsChanged();
}

void UpdateChecker::check()
{
    if (inFlight_) {
        return;
    }

    inFlight_ = true;
    sourceIndex_ = 0;
    publish(QStringLiteral("checking"));
    requestManifest();
}

void UpdateChecker::requestManifest()
{
    if (sourceIndex_ >= sources_.size()) {
        inFlight_ = false;
        publish(
            QStringLiteral("error"),
            {{QStringLiteral("error"), QStringLiteral("无法连接更新服务器")}});
        return;
    }

    QNetworkRequest request(
        QUrl(sources_.at(sourceIndex_) + QStringLiteral("/latest.json")));
    request.setAttribute(
        QNetworkRequest::RedirectPolicyAttribute,
        QNetworkRequest::NoLessSafeRedirectPolicy);
    request.setTransferTimeout(kRequestTimeoutMs);
    request.setHeader(
        QNetworkRequest::UserAgentHeader,
        QStringLiteral("HotKeyHub/%1 (Windows)").arg(currentVersion_));
    request.setRawHeader("Cache-Control", "no-cache");

    QNetworkReply* reply = network_->get(request);
    connect(reply, &QNetworkReply::finished, this, [this, reply] {
        handleReply(reply);
    });
}

void UpdateChecker::handleReply(QNetworkReply* reply)
{
    const QUrl manifestUrl = reply->url();
    const bool failed = reply->error() != QNetworkReply::NoError;
    const QByteArray payload = failed ? QByteArray() : reply->readAll();
    reply->deleteLater();

    if (failed) {
        ++sourceIndex_;
        requestManifest();
        return;
    }

    const QJsonDocument document = QJsonDocument::fromJson(payload);
    if (!document.isObject()) {
        inFlight_ = false;
        publish(
            QStringLiteral("error"),
            {{QStringLiteral("error"), QStringLiteral("更新信息无法解析")}});
        return;
    }

    const QJsonObject root = document.object();
    const QJsonObject installer = root.value(QStringLiteral("installer")).toObject();
    const QString latestVersion = root.value(QStringLiteral("version")).toString().trimmed();
    QString downloadUrl = installer.value(QStringLiteral("url")).toString().trimmed();
    if (downloadUrl.isEmpty()) {
        downloadUrl = root.value(QStringLiteral("downloadUrl")).toString().trimmed();
    }

    if (latestVersion.isEmpty() || downloadUrl.isEmpty()) {
        inFlight_ = false;
        publish(
            QStringLiteral("error"),
            {{QStringLiteral("error"), QStringLiteral("更新信息不完整")}});
        return;
    }

    inFlight_ = false;

    QVariantMap extra;
    extra.insert(QStringLiteral("latestVersion"), latestVersion);
    extra.insert(
        QStringLiteral("downloadUrl"),
        manifestUrl.resolved(QUrl(downloadUrl)).toString());
    extra.insert(QStringLiteral("notes"), manifestNotes(root.value(QStringLiteral("notes"))));
    extra.insert(
        QStringLiteral("size"),
        static_cast<qlonglong>(installer.value(QStringLiteral("size")).toDouble()));
    extra.insert(
        QStringLiteral("sha256"), installer.value(QStringLiteral("sha256")).toString().trimmed());

    const bool newer = compareVersions(latestVersion, currentVersion_) > 0;
    publish(newer ? QStringLiteral("available") : QStringLiteral("latest"), extra);
}

bool UpdateChecker::openLink(const QString& url)
{
    const QUrl target(url.trimmed());
    const QString scheme = target.scheme().toLower();
    if (!target.isValid() || target.host().isEmpty()
        || (scheme != QStringLiteral("http") && scheme != QStringLiteral("https"))) {
        return false;
    }

    return QDesktopServices::openUrl(target);
}

void UpdateChecker::publish(const QString& phase, const QVariantMap& extra)
{
    QVariantMap state;
    state.insert(QStringLiteral("phase"), phase);
    state.insert(QStringLiteral("currentVersion"), currentVersion_);
    for (auto it = extra.constBegin(); it != extra.constEnd(); ++it) {
        state.insert(it.key(), it.value());
    }

    emit stateChanged(state);
}

int UpdateChecker::compareVersions(const QString& left, const QString& right)
{
    const auto segments = [](const QString& value) {
        QList<int> numbers;
        static const QRegularExpression digits(QStringLiteral("^(\\d+)"));
        const QStringList items =
            value.split(QLatin1Char('-')).first().split(QLatin1Char('.'), Qt::SkipEmptyParts);
        for (const QString& item : items) {
            const QRegularExpressionMatch match = digits.match(item.trimmed());
            numbers.push_back(match.hasMatch() ? match.captured(1).toInt() : 0);
        }
        while (!numbers.isEmpty() && numbers.last() == 0) {
            numbers.removeLast();
        }
        return numbers;
    };

    const QList<int> leftParts = segments(left);
    const QList<int> rightParts = segments(right);
    const int count = qMax(leftParts.size(), rightParts.size());
    for (int index = 0; index < count; ++index) {
        const int leftValue = index < leftParts.size() ? leftParts.at(index) : 0;
        const int rightValue = index < rightParts.size() ? rightParts.at(index) : 0;
        if (leftValue != rightValue) {
            return leftValue < rightValue ? -1 : 1;
        }
    }

    return 0;
}

} // namespace HotKeyHub
