document.addEventListener('DOMContentLoaded', () => {
    const downloadButton = document.getElementById('downloadButton');
    const statusDiv = document.getElementById('status');

    downloadButton.addEventListener('click', () => {
        statusDiv.textContent = 'Scanning for JPEGs...';
        downloadButton.disabled = true;

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs.length === 0) {
                statusDiv.textContent = 'Error: No active tab found.';
                downloadButton.disabled = false;
                return;
            }
            const currentTab = tabs[0];

            chrome.scripting.executeScript({
                target: { tabId: currentTab.id },
                function: scanPageForImages
            }, (results) => {
                if (chrome.runtime.lastError) {
                    statusDiv.textContent = 'Error: ' + chrome.runtime.lastError.message;
                    downloadButton.disabled = false;
                    return;
                }
                
                const imageUrls = results[0].result;

                if (imageUrls && imageUrls.length > 0) {
                    statusDiv.textContent = `Found ${imageUrls.length} JPEGs. Starting downloads...`;
                    chrome.runtime.sendMessage({ action: "downloadAllImages", urls: imageUrls }, (response) => {
                        if (response && response.success) {
                            statusDiv.textContent = `Successfully started ${imageUrls.length} downloads!`;
                        } else {
                            statusDiv.textContent = 'Download failed to start.';
                        }
                        setTimeout(() => {
                            downloadButton.disabled = false;
                            statusDiv.textContent = 'Ready to scan again.';
                        }, 3000);
                    });
                } else {
                    statusDiv.textContent = 'No supported JPEG images found on this page.';
                    downloadButton.disabled = false;
                }
            });
        });
    });

    /**
     * This function now normalizes URLs to prevent duplicates.
     */
    function scanPageForImages() {
        const modifiedUrls = new Set();
        const imageElements = document.querySelectorAll('img');

        imageElements.forEach(img => {
            const originalUrl = img.src;
            if (!originalUrl) return;

            const path = originalUrl.split('?')[0];
            if (path.toLowerCase().endsWith('.png')) {
                return;
            }

            let finalUrl = originalUrl;

            // Apply modification rules
            if (finalUrl.includes('/userfiles/resized/')) {
                finalUrl = finalUrl.replace('/resized/', '/');
            }
            if (finalUrl.includes('_700.jpg')) {
                finalUrl = finalUrl.replace(/_700\.jpg/gi, '.jpg');
            }
            if (finalUrl.includes('/styles/scale_')) {
                finalUrl = finalUrl.replace(/\/styles\/scale_\d+\/s3/, '');
            }
            
            // Only proceed if the URL was actually modified.
            if (finalUrl !== originalUrl) {
                // --- THIS IS THE FIX ---
                // Decode the URL to a standard format to catch duplicates.
                // e.g., converts "Parker_%28Mark" to "Parker_(Mark"
                const normalizedUrl = decodeURIComponent(finalUrl);
                modifiedUrls.add(normalizedUrl);
                // --- END OF FIX ---
            }
        });

        return Array.from(modifiedUrls);
    }
});