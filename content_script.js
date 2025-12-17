// content_script.js
// Listens for a message from the popup to start extracting data.
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request === 'EXTRACT_PROFILE') {
        const profileData = extractProfileData();
        sendResponse({ profile: profileData });
        return true; // Indicates the response is sent asynchronously
    }
});

/**
 * Helper function to safely query and return text content.
 * @param {string} selector - CSS selector.
 * @returns {string} - Extracted text or empty string.
 */
function safeQuery(selector) {
    const el = document.querySelector(selector);
    // Use innerText to get formatted text, or trim to remove excess whitespace
    return el ? el.innerText.trim() : '';
}

/**
 * Extracts profile data using common LinkedIn selectors and added fallbacks.
 */
function extractProfileData() {
    
    // 1. Name: Trying common classes, falling back to H1 in main content, and finally the page title.
    const name = safeQuery('h1.text-heading-xl') || 
                 safeQuery('main h1') ||           
                 (document.title.split('|')[0] || '').trim(); // Most resilient fallback: Use page title
    
    // 2. Headline: Targeting the smaller text directly below the name with multiple fallbacks.
    const headline = safeQuery('.pv-text-details__left-panel div.text-body-medium') ||
                     safeQuery('div.text-body-medium.profile-contextual-s-headline') ||
                     safeQuery('div.pv-text-details__left-panel .text-body-small') || // Trying a smaller text size class
                     safeQuery('.text-body-medium:nth-child(2)'); 
    
    // 3. About: Targeting the text content of the About section with added fallbacks.
    const about = safeQuery('.pv-about-section .pv-shared-text-node__text') ||
                  safeQuery('#about-section .pv-shared-text-node__text') ||
                  safeQuery('.core-section-container__content .pv-shared-text-node__text'); 
    
    // --- Experience Extraction (Simplified) ---
    // Focus on the first few entries visible at the top of the profile.
    // Combining list selectors for resilience
    const experienceElements = Array.from(document.querySelectorAll('#experience-section li.pv-profile-section__list-item, #experience li.pvs-list__paged-list-item, #experience li.artdeco-list__item'));
    
    const experience = experienceElements.slice(0, 3).map(el => {
        // Look for common titles and company names within the list item
        const titleEl = el.querySelector('h3, .pvs-entity__primary-title, .t-bold:nth-child(1)');
        const companyEl = el.querySelector('.pv-entity__secondary-title, .pvs-entity__secondary-card-title, .t-normal:nth-child(2)');
        const dateRangeEl = el.querySelector('.pv-entity__date-range span:last-child, .pvs-entity__caption-wrapper span:last-child');

        return {
            title: titleEl ? titleEl.innerText.trim() : 'N/A',
            company: companyEl ? companyEl.innerText.trim() : 'N/A',
            dateRange: dateRangeEl ? dateRangeEl.innerText.trim() : 'N/A',
        };
    });

    return {
        name,
        headline,
        about,
        experience
    };
}