import QtQuick
import QtWebChannel
import QtWebEngine

Item {
    id: root

    property string htmlSource
    property url htmlBaseUrl
    property string pageState: "starting"
    objectName: "clientHost"

    WebChannel {
        id: clientChannel
        Component.onCompleted: registerObjects({
            "hotkeyBridge": hotkeyBridge,
            "updateChecker": updateChecker
        })
    }

    WebEngineView {
        id: clientView
        objectName: "clientView"
        anchors.fill: parent
        url: ""
        webChannel: clientChannel

        Component.onCompleted: {
            if (root.htmlSource.length > 0) {
                loadHtml(root.htmlSource, root.htmlBaseUrl)
            }
        }

        onLoadingChanged: function(loadRequest) {
            root.pageState = "load-status:" + loadRequest.status
        }
    }

    onHtmlSourceChanged: {
        if (htmlSource.length > 0) {
            clientView.loadHtml(htmlSource, htmlBaseUrl)
        }
    }

    function reloadPage() {
        if (htmlSource.length > 0) {
            clientView.loadHtml(htmlSource, htmlBaseUrl)
        }
    }
}
