#pragma once

#include <QObject>
#include <QStringList>
#include <QVariantMap>

class QNetworkAccessManager;
class QNetworkReply;

namespace HotKeyHub {

// Fetches the release manifest published on the update server and compares it
// with the running build. The manifest lives next to the installer so a release
// only needs one JSON file and one executable on the server.
class UpdateChecker final : public QObject {
    Q_OBJECT
    Q_PROPERTY(QStringList dismissedVersions READ dismissedVersions NOTIFY dismissedVersionsChanged)

public:
    explicit UpdateChecker(QString currentVersion, QObject* parent = nullptr);

    Q_INVOKABLE void check();
    Q_INVOKABLE void dismissUpdateVersion(const QString& version);
    Q_INVOKABLE bool openLink(const QString& url);
    Q_INVOKABLE QString currentVersion() const;
    QStringList dismissedVersions() const;

    // Published manifest URLs, tried in order. hotkeyhub.lumaforge.cn is the
    // public entry point; the plain-HTTP host and the server IP keep the
    // channel working before the TLS certificate covers the subdomain.
    static QStringList defaultSources();

signals:
    void stateChanged(const QVariantMap& state);
    void dismissedVersionsChanged();

private:
    void requestManifest();
    void handleReply(QNetworkReply* reply);
    void publish(const QString& phase, const QVariantMap& extra = {});
    static int compareVersions(const QString& left, const QString& right);

    QString currentVersion_;
    QStringList dismissedVersions_;
    QStringList sources_;
    int sourceIndex_ = 0;
    bool inFlight_ = false;
    QNetworkAccessManager* network_ = nullptr;
    QNetworkAccessManager* directNetwork_ = nullptr;
};

} // namespace HotKeyHub
