chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "downloadImage" && request.url) {
        chrome.downloads.download({
            url: request.url,
            saveAs: false // Set to true if you want a save dialog
        }, (downloadId) => {
            if (chrome.runtime.lastError) {
                console.error("Download failed:", chrome.runtime.lastError.message);
                sendResponse({ success: false, error: chrome.runtime.lastError.message });
            } else if (downloadId) {
                console.log("Download started with ID:", downloadId);
                sendResponse({ success: true, downloadId: downloadId });
            } else {
                console.warn("Download did not start, no error reported.");
                sendResponse({ success: false, error: "Download did not start." });
            }
        });
        return true; // Indicates an asynchronous response
    }
});