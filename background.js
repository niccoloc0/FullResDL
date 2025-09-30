chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "downloadAllImages" && Array.isArray(request.urls)) {
        
        request.urls.forEach(url => {
            if (!url) return; 

            // --- UPDATED SAFETY CHECK: JPEGs ONLY ---
            try {
                const path = new URL(url).pathname;

                // The list of valid extensions now ONLY includes JPEG formats.
                const validImageExtensions = ['.jpg', '.jpeg'];
                const isJpeg = validImageExtensions.some(ext => path.toLowerCase().endsWith(ext));

                // If the URL is not a JPEG, we refuse to download it.
                if (!isJpeg) {
                    console.warn('SAFETY CHECK BLOCKED non-jpeg download:', url);
                    return;
                }
            } catch (e) {
                console.error('SAFETY CHECK BLOCKED invalid URL:', url, e);
                return;
            }
            // --- END OF UPDATED SAFETY CHECK ---

            chrome.downloads.download({
                url: url,
                saveAs: false
            }, (downloadId) => {
                if (chrome.runtime.lastError) {
                    console.error(`Download failed for ${url}: ${chrome.runtime.lastError.message}`);
                }
            });
        });
        
        sendResponse({ success: true });
        return true;
    }
});