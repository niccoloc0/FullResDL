chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "downloadAllImages" && Array.isArray(request.urls)) {
        
        request.urls.forEach(url => {
            if (!url) return;

            // Basic safety check for image extension
            try {
                const path = new URL(url).pathname;
                const validImageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp']; // Expanded slightly
                const isImage = validImageExtensions.some(ext => path.toLowerCase().endsWith(ext));
                if (!isImage) {
                    console.warn('SAFETY CHECK BLOCKED non-image download:', url);
                    return;
                }
            } catch (e) {
                console.error('SAFETY CHECK BLOCKED invalid URL:', url, e);
                return;
            }

            // --- NEW: Dynamic Download Options ---
            const downloadOptions = { url: url };

            // If a folderName is provided (for bulk downloads), create a subfolder path.
            if (request.folderName && typeof request.folderName === 'string' && request.folderName.length > 0) {
                // Extract the original filename from the URL
                const filename = url.substring(url.lastIndexOf('/') + 1).split('?')[0];
                // Sanitize filename just in case, though it's less critical here
                const safeFilename = filename.replace(/[<>:"/\\|?*]/g, '_');
                downloadOptions.filename = `${request.folderName}/${safeFilename}`;
            }
            // --- END OF NEW LOGIC ---

            chrome.downloads.download(downloadOptions, (downloadId) => {
                if (chrome.runtime.lastError) {
                    console.error(`Download failed for ${url}: ${chrome.runtime.lastError.message}`);
                }
            });
        });
        
        sendResponse({ success: true });
        return true;
    }
});