function extractProfile() {
const profile = {};
// Attempt to find the name using multiple selectors for robustness
profile.name = document.querySelector('h1')?.innerText?.trim() ||
document.querySelector('.text-heading-xlarge')?.innerText?.trim() || "";

// Attempt to find the headline using multiple selectors
profile.headline = document.querySelector('.pv-text-details__left-panel .text-body-medium')?.innerText?.trim() ||
document.querySelector('.text-body-medium.break-words')?.innerText?.trim() || "";

// Attempt to find the "About" section
profile.about = document.querySelector('.pv-about__summary-text')?.innerText?.trim() ||
document.querySelector('.artdeco-card__subtitle')?.innerText?.trim() || "";

// Attempt to find current company from the top experience entry
profile.currentCompany = document.querySelector('#experience-section li h3')?.innerText?.trim() || "";

// Extract a list of top experience entries
const exEls = document.querySelectorAll('#experience-section li .pv-entity__summary-info');
profile.experience = [];
exEls.forEach((el) => {
const title = el.querySelector('h3')?.innerText?.trim() || "";
const company = el.querySelector('.pv-entity__secondary-title')?.innerText?.trim() || "";
const dateRange = el.querySelector('.pv-entity__date-range span:nth-child(2)')?.innerText?.trim() || "";
if (title || company) profile.experience.push({ title, company, dateRange });
});

return profile;
}

// Listen for a message from the popup to trigger extraction
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
if (msg === 'EXTRACT_PROFILE') {
const data = extractProfile();
respond({ profile: data, url: location.href });
}
});