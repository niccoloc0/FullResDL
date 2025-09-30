document.addEventListener('DOMContentLoaded', () => {
    const downloadButton = document.getElementById('downloadButton');
    const statusDiv = document.getElementById('status');

    downloadButton.addEventListener('click', () => {
        statusDiv.textContent = 'Processing...';
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs.length === 0) {
                statusDiv.textContent = 'No active tab found.';
                return;
            }
            const currentTab = tabs[0];
            chrome.scripting.executeScript({
                target: { tabId: currentTab.id },
                function: getAndModifyUrl
            }, (results) => {
                if (chrome.runtime.lastError) {
                    statusDiv.textContent = 'Error: ' + chrome.runtime.lastError.message;
                    return;
                }
                const modifiedUrl = results[0].result;
                if (modifiedUrl) {
                    chrome.runtime.sendMessage({ action: "downloadImage", url: modifiedUrl }, (response) => {
                        if (response && response.success) {
                            statusDiv.textContent = 'Download started!';
                        } else {
                            statusDiv.textContent = 'Failed to download or URL not recognized.';
                        }
                    });
                } else {
                    statusDiv.textContent = 'URL not recognized or not an image page.';
                }
            });
        });
    });

    function getAndModifyUrl() {
        const url = window.location.href;

        // UPDATED CHECK for the Amazon URL pattern. It's now more general.
        if (url.includes('media.press.amazonmgmstudios.com/userfiles/resized/')) {
            let newUrl = url.replace('/resized/', '/');
            newUrl = newUrl.replace(/_700\.jpg/i, '.jpg');
            return newUrl;
        }
        
        // ELSE, check for the HBO/Turner URL pattern
        else if (url.includes('static.cdn.turner.com/styles/scale_')) {
            const newUrl = url.replace(/\/styles\/scale_\d+\/s3/, '');
            return newUrl;
        }

        // If neither pattern matches, return null
        return null;
    }
});