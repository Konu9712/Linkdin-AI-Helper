const API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent";
const resumeTextarea = document.getElementById('resume-text');
const resumeSelect = document.getElementById('resume-select');
const saveResumeBtn = document.getElementById('save-resume');
const deleteResumeBtn = document.getElementById('delete-resume');
const newResumeNameInput = document.getElementById('new-resume-name');

const loadBtn = document.getElementById('load');
const statusDiv = document.getElementById('status');
const generatedTextarea = document.getElementById('generated');
const copyBtn = document.getElementById('copy');
const downloadBtn = document.getElementById('download');
const apiKeyInput = document.getElementById('api-key');

// New Input
const maxWordCountInput = document.getElementById('max-word-count');

// Sliders and Value Displays
const humorSlider = document.getElementById('humor-level');
const personalizeSlider = document.getElementById('personalize-level');
const empathySlider = document.getElementById('empathy-level');
const humorValSpan = document.getElementById('humor-val');
const personalizeValSpan = document.getElementById('personalize-val');
const empathyValSpan = document.getElementById('empathy-val');

// Status Color Variables (Matches the professional light theme in popup.html)
const STATUS_SUCCESS_BG = '#d4edda';
const STATUS_SUCCESS_COLOR = '#155724';
const STATUS_ERROR_BG = '#f8d7da';
const STATUS_ERROR_COLOR = '#721c24';
const STATUS_INFO_BG = '#e6f7ff';
const STATUS_INFO_COLOR = '#005a8d';


/** Sets the status message with corresponding styles. */
function setStatus(message, type = 'info') {
    statusDiv.innerText = message;
    if (type === 'success') {
        statusDiv.style.backgroundColor = STATUS_SUCCESS_BG;
        statusDiv.style.color = STATUS_SUCCESS_COLOR;
        statusDiv.style.border = '1px solid #c3e6cb';
    } else if (type === 'error') {
        statusDiv.style.backgroundColor = STATUS_ERROR_BG;
        statusDiv.style.color = STATUS_ERROR_COLOR;
        statusDiv.style.border = '1px solid #f5c6cb';
    } else { // info
        statusDiv.style.backgroundColor = STATUS_INFO_BG;
        statusDiv.style.color = STATUS_INFO_COLOR;
        statusDiv.style.border = '1px solid #b3e5fc';
    }
}


// --- Helper Functions for Local Storage ---

/** Loads API Key from storage, if available. */
function loadApiKey() {
    chrome.storage.local.get(['geminiApiKey'], (result) => {
        if (result.geminiApiKey) {
            apiKeyInput.value = result.geminiApiKey;
            console.log("API Key loaded.");
        }
    });
}

/** Saves API Key to storage. */
function saveApiKey() {
    const apiKey = apiKeyInput.value.trim();
    if (apiKey) {
        chrome.storage.local.set({ geminiApiKey: apiKey });
        console.log("API Key saved.");
    }
}

/** Initializes the resume manager state */
function loadResumes() {
    chrome.storage.local.get(['resumes', 'selectedResume'], (result) => {
        const resumes = result.resumes || {};
        const selectedKey = result.selectedResume;
        
        // Populate the dropdown
        resumeSelect.innerHTML = '';
        const keys = Object.keys(resumes);

        if (keys.length === 0) {
            resumeSelect.innerHTML = '<option value="default">No Resumes Saved</option>';
            // Set a placeholder value for initial state
            resumeTextarea.value = "Enter your core professional summary, skills, and past achievements here. This text will be used to personalize the email body.";
            deleteResumeBtn.disabled = true;
            return;
        }

        keys.forEach(key => {
            const option = document.createElement('option');
            option.value = key;
            option.textContent = key;
            resumeSelect.appendChild(option);
        });

        // Set the selected resume
        const keyToSelect = selectedKey && resumes[selectedKey] ? selectedKey : keys[0];
        resumeSelect.value = keyToSelect;
        resumeTextarea.value = resumes[keyToSelect] || '';
        deleteResumeBtn.disabled = false;
    });
}

/** Saves the current text as a new resume version or updates existing. */
function handleSaveResume() {
    const resumeText = resumeTextarea.value.trim();
    let name = newResumeNameInput.value.trim();
    const currentSelected = resumeSelect.value;
    
    if (!resumeText) {
        setStatus("Error: Resume data cannot be empty!", 'error');
        return;
    }

    // If no name is provided, assume update of the currently selected version
    if (!name && currentSelected !== 'default') {
        name = currentSelected;
    } else if (!name || name === 'default') {
        // If it's a new version and no name is provided
        name = 'Untitled Resume ' + (Object.keys(resumeSelect.options).length + 1);
    }
    
    // Save to storage
    chrome.storage.local.get(['resumes'], (result) => {
        const resumes = result.resumes || {};
        resumes[name] = resumeText;
        
        chrome.storage.local.set({ resumes: resumes, selectedResume: name }, () => {
            newResumeNameInput.value = ''; // Clear new name input
            loadResumes(); // Reload UI
            setStatus(`Success: Resume version "${name}" saved.`, 'success');
        });
    });
}

/** Deletes the currently selected resume version. */
function handleDeleteResume() {
    const keyToDelete = resumeSelect.value;
    // We are using a custom modal/confirmation window as alert() is disallowed.
    if (keyToDelete && keyToDelete !== 'default' && window.confirm(`Are you sure you want to delete the resume version: "${keyToDelete}"?`)) {
        chrome.storage.local.get(['resumes'], (result) => {
            const resumes = result.resumes || {};
            delete resumes[keyToDelete];
            chrome.storage.local.set({ resumes: resumes, selectedResume: null }, () => {
                loadResumes();
                setStatus(`Success: Resume version "${keyToDelete}" deleted.`, 'success');
            });
        });
    }
}

// --- Event Listeners ---

// Resume Manager Events
resumeSelect.addEventListener('change', () => {
    const key = resumeSelect.value;
    chrome.storage.local.get(['resumes'], (result) => {
        const resumes = result.resumes || {};
        resumeTextarea.value = resumes[key] || '';
        chrome.storage.local.set({ selectedResume: key });
    });
});
saveResumeBtn.addEventListener('click', handleSaveResume);
deleteResumeBtn.addEventListener('click', handleDeleteResume);

// Slider Events (Update the displayed value next to the label)
humorSlider.addEventListener('input', () => humorValSpan.textContent = humorSlider.value);
personalizeSlider.addEventListener('input', () => personalizeValSpan.textContent = personalizeSlider.value);
empathySlider.addEventListener('input', () => empathyValSpan.textContent = empathySlider.value);

// API Key Save Event
apiKeyInput.addEventListener('change', saveApiKey);

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    loadApiKey();
    loadResumes();
    setStatus("Ready: Load a LinkedIn profile to begin.", 'info');
});

// --- Core Email Generation Logic ---

function generatePrompt(profile, targetRole, humor, personalize, empathy, resumeText, maxWordCount) {
    // This is the System Instruction for the model
    const systemPrompt = `You are an expert personalized outreach writer. Your goal is to draft a professional email based on the user's profile information (their resume summary) and the LinkedIn profile details of the recipient.
        
        Instructions:
        1. **Length:** The email must be approximately **${maxWordCount} words long**.
        2. **Tone:** Adjust the tone based on Humor (1=Serious, 10=Very Funny) and Empathy (1=Transactional, 10=Warm/Understanding).
        3. **Personalization:** Use the Personalization score (1=General, 10=Deep Dive) to determine how many specific details from the LinkedIn profile (headline, experience, company) you must reference.
        4. **Role/Company:** The user is applying for "${targetRole}".
        5. **User Background:** The user's core resume/background is: "${resumeText}". Integrate this naturally.
        6. **Format:** Keep the email concise, professional, and ready-to-send. Include a clear call-to-action (like asking for a referral or quick chat). Do not include the subject line or signature in your response, just the email body.

        Recipient Profile Data to Reference:
        Name: ${profile.name}
        Headline: ${profile.headline}
        About Section: ${profile.about}
        Top Experience: ${profile.experience.map(e => `${e.title} at ${e.company} (${e.dateRange})`).join('; ')}
        
        Parameters:
        Humor: ${humor}/10
        Personalization: ${personalize}/10
        Empathy: ${empathy}/10
        Word Count Target: ${maxWordCount}
    `;

    // The User Query simply asks the model to execute the system prompt
    return {
        systemPrompt: systemPrompt,
        userQuery: "Draft the personalized email body now, starting with 'Hi [Name],'"
    };
}


async function fetchEmailFromAI(systemInstruction, userQuery, apiKey) {
    setStatus("Processing: Generating email with AI model...", 'info');

    const apiUrl = `${API_URL}?key=${apiKey}`;

    const payload = {
        contents: [{ parts: [{ text: userQuery }] }],
        systemInstruction: {
            parts: [{ text: systemInstruction }]
        },
    };

    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        
        const generatedText = result.candidates?.[0]?.content?.parts?.[0]?.text;

        if (generatedText) {
            setStatus("Success: Email generated successfully.", 'success');
            return generatedText;
        } else {
            const error = result.error?.message || JSON.stringify(result);
            throw new Error(`AI generation failed: ${error}`);
        }

    } catch (e) {
        setStatus(`Error: AI generation failed. Check your API key or network connection. Details: ${e.message}`, 'error');
        console.error("Fetch error:", e);
        return null;
    }
}


loadBtn.onclick = async () => {
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
        setStatus("Error: Please enter your Gemini API Key first.", 'error');
        return;
    }
    
    // 1. Get user inputs
    const targetRole = document.getElementById('target-role').value || 'a potential role';
    const maxWordCount = maxWordCountInput.value.trim() || '150'; // Read new input
    const humor = humorSlider.value;
    const personalize = personalizeSlider.value;
    const empathy = empathySlider.value;
    const resumeText = resumeTextarea.value.trim();
    
    if (!resumeText || resumeSelect.value === 'default') {
        setStatus("Error: Please paste and save your resume summary text before generating.", 'error');
        return;
    }

    // 2. Extract profile data
    setStatus("Processing: Requesting profile data...", 'info');

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Execute content script (content_script.js) and send message
    try {
        await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content_script.js']
        });

        chrome.tabs.sendMessage(tab.id, 'EXTRACT_PROFILE', async (resp) => {
            if (!resp || !resp.profile || !resp.profile.name) {
                setStatus("Error: Could not extract profile. Ensure you are on a LinkedIn profile page.", 'error');
                return;
            }
            
            setStatus(`Processing: Profile for ${resp.profile.name} loaded. Sending to AI...`, 'info');
            
            // 3. Generate prompt and fetch email
            const { systemPrompt, userQuery } = generatePrompt(resp.profile, targetRole, humor, personalize, empathy, resumeText, maxWordCount);
            const emailBody = await fetchEmailFromAI(systemPrompt, userQuery, apiKey);
            
            if (emailBody) {
                // Prepend Subject and Signature for user convenience
                const subject = `Inquiry: ${targetRole} - Reference: ${resp.profile.name}'s Profile`;
                const finalEmail = `Subject: ${subject}\n\n${emailBody}\n\n---\n[Your Name & Contact Info]`;
                generatedTextarea.value = finalEmail;
            }
        });
    } catch (e) {
        setStatus(`Error: Script execution failed: ${e.message}`, 'error');
        console.error(e);
    }
};

copyBtn.onclick = async () => {
    try {
        // Standard method for copying text to the clipboard in extension popups
        generatedTextarea.select();
        document.execCommand('copy');
        copyBtn.innerText = "COPIED!";
        setTimeout(() => copyBtn.innerText = "Copy to Clipboard", 1500);
    } catch (err) {
        console.error('Failed to copy text:', err);
        setStatus("Action Failed: Manual copy required.", 'error');
    }
};

downloadBtn.onclick = () => {
  const blob = new Blob([generatedTextarea.value], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ai_outreach_email.txt';
  a.click();
  URL.revokeObjectURL(url);
};
