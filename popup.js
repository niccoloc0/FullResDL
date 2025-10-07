document.addEventListener('DOMContentLoaded', () => {
    const downloadButton = document.getElementById('downloadButton');
    const statusDiv = document.getElementById('status');
    const progressContainer = document.getElementById('progress-container');
    const progressBar = document.getElementById('progress-bar');

    // Make the event listener async to handle fetching page details cleanly
    downloadButton.addEventListener('click', async () => {
        statusDiv.textContent = 'Scanning for images...';
        downloadButton.disabled = true;
        progressBar.style.width = '0%';
        progressContainer.style.display = 'none';

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab) {
                throw new Error('No active tab found.');
            }

            // --- NEW: Fetch page title first ---
            const titleResults = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                function: getPageTitle,
            });
            const pageTitle = titleResults[0].result || 'Untitled';
            
            // Now, fetch all image sources
            const imageSrcResults = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                function: getAllImageSrc,
            });
            const imageUrls = imageSrcResults[0].result;

            if (!imageUrls || imageUrls.length === 0) {
                statusDiv.textContent = 'No images found on this page.';
                downloadButton.disabled = false;
                return;
            }

            // Process images and pass the pageTitle to the final download function
            processImagesWithProgress(imageUrls, pageTitle);

        } catch (error) {
            statusDiv.textContent = 'Error: ' + error.message;
            downloadButton.disabled = false;
        }
    });

    const getPageTitle = () => document.title;
    const getAllImageSrc = () => Array.from(document.querySelectorAll('img')).map(img => img.src);

    function processImagesWithProgress(imageUrls, pageTitle) {
        progressContainer.style.display = 'block';
        const modifiedUrls = new Set();
        const totalImages = imageUrls.length;
        let processedCount = 0;

        const processChunk = () => {
            const batchSize = 10;
            let batchCount = 0;
            while (batchCount < batchSize && processedCount < totalImages) {
                const originalUrl = imageUrls[processedCount];
                if (originalUrl) {
                    const isHeaderImage = originalUrl.toLowerCase().includes('header_image');

                    if (!isHeaderImage) {
                        let finalUrl = originalUrl;
                        // Apply modification rules
                        if (finalUrl.includes('static.cdn.turner.com/styles/')) {
                            finalUrl = finalUrl.replace(/\/styles\/[a-zA-Z0-9_]+\/s3/, '');
                        }
                        if (finalUrl.includes('/userfiles/resized/')) {
                            finalUrl = finalUrl.replace('/resized/', '/');
                        }
                        if (finalUrl.includes('_700.jpg')) {
                            finalUrl = finalUrl.replace(/_700\.jpg/gi, '.jpg');
                        }
                        if (finalUrl.includes('/styles/scale_')) {
                            finalUrl = finalUrl.replace(/\/styles\/scale_\d+\/s3/, '');
                        }
                        
                        if (finalUrl !== originalUrl) {
                            const cleanUrl = finalUrl.split('?')[0];
                            const normalizedUrl = decodeURIComponent(cleanUrl);
                            modifiedUrls.add(normalizedUrl);
                        }
                    }
                }
                processedCount++;
                batchCount++;
            }

            const progressPercentage = (processedCount / totalImages) * 100;
            progressBar.style.width = `${progressPercentage}%`;
            statusDiv.textContent = `Scanning... (${processedCount}/${totalImages})`;
            
            if (processedCount < totalImages) {
                setTimeout(processChunk, 0);
            } else {
                // Pass pageTitle to the download function
                downloadModifiedImages(Array.from(modifiedUrls), pageTitle);
            }
        };
        processChunk();
    }

    function downloadModifiedImages(finalImageUrls, pageTitle) {
        const imageCount = finalImageUrls.length;
        const message = { action: "downloadAllImages", urls: finalImageUrls };

        if (imageCount > 1) {
            // --- BULK DOWNLOAD LOGIC ---
            // Sanitize the title to create a valid folder name
            const folderName = pageTitle.replace(/[<>:"/\\|?*]/g, '_').replace(/ /g, ' ').trim();
            message.folderName = folderName;
            statusDiv.textContent = `Found ${imageCount} images. Downloading to folder "${folderName}"...`;
        } else if (imageCount === 1) {
            // --- SINGLE DOWNLOAD LOGIC ---
            // No folderName is added to the message
            statusDiv.textContent = 'Found 1 image. Starting download...';
        } else {
            statusDiv.textContent = 'No supported images found to download.';
        }

        if (imageCount > 0) {
            chrome.runtime.sendMessage(message, (response) => {
                if (!response || !response.success) {
                    statusDiv.textContent = 'Download failed to start.';
                }
            });
        }

        setTimeout(() => {
            downloadButton.disabled = false;
            statusDiv.textContent = 'Ready to find images.';
            progressContainer.style.display = 'none';
        }, 3000);
    }
});