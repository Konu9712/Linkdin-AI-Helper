const API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"; // CORRECTED MODEL NAME
const resumeTextarea = document.getElementById('resume-text');
const resumeSelect = document.getElementById('resume-select');
const saveResumeBtn = document.getElementById('save-resume');
const deleteResumeBtn = document.getElementById('delete-resume');
const newResumeNameInput = document.getElementById('new-resume-name');

const loadBtn = document.getElementById('load');
const statusDiv = document.getElementById('status');
const copyBtn = document.getElementById('copy'); // Old button, kept for consistency but not used in new UI
const downloadBtn = document.getElementById('download');
const apiKeyInput = document.getElementById('api-key');

// New UI Elements
const subjectOutput = document.getElementById('subject-output');
const bodyOutput = document.getElementById('body-output');
const copySubjectBtn = document.getElementById('copy-subject-btn');
const copyBodyBtn = document.getElementById('copy-body-btn');
const regenerateBtn = document.getElementById('regenerate-btn');
const suggestionInput = document.getElementById('regeneration-suggestion'); // Reference for suggestion box

// Input Sliders
const maxWordCountInput = document.getElementById('max-word-count');
const humorSlider = document.getElementById('humor-level');
const personalizeSlider = document.getElementById('personalize-level');
const empathySlider = document.getElementById('empathy-level');
const straightforwardSlider = document.getElementById('straightforward-level'); 
const uniquenessSlider = document.getElementById('uniqueness-level'); 

// Slider Value Displays
const humorValSpan = document.getElementById('humor-val');
const personalizeValSpan = document.getElementById('personalize-val');
const empathyValSpan = document.getElementById('empathy-val');
const straightforwardValSpan = document.getElementById('straightforward-val'); 
const uniquenessValSpan = document.getElementById('uniqueness-val'); 

// Global state to store last successful profile data for regeneration
let lastProfileData = null;
let lastTargetRole = '';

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
    // Removed window.confirm() as it is disallowed in the iframe environment.
    if (keyToDelete && keyToDelete !== 'default') {
        chrome.storage.local.get(['resumes'], (result) => {
            const resumes = result.resumes || {};
            delete resumes[keyToDelete];
            // Clear selected resume if it was deleted
            const newSelected = Object.keys(resumes).length > 0 ? Object.keys(resumes)[0] : null;

            chrome.storage.local.set({ resumes: resumes, selectedResume: newSelected }, () => {
                loadResumes();
                setStatus(`Success: Resume version "${keyToDelete}" deleted.`, 'success');
            });
        });
    } else {
        setStatus("Error: Cannot delete default or unsaved resume.", 'error');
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
straightforwardSlider.addEventListener('input', () => straightforwardValSpan.textContent = straightforwardSlider.value); 
uniquenessSlider.addEventListener('input', () => uniquenessValSpan.textContent = uniquenessSlider.value); 

// API Key Save Event
apiKeyInput.addEventListener('change', saveApiKey);

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    loadApiKey();
    loadResumes();
    setStatus("Ready: Load a LinkedIn profile to begin.", 'info');
});

// --- Core Email Generation Logic ---

function generatePrompt(profile, targetRole, humor, personalize, empathy, straightforward, uniqueness, resumeText, maxWordCount, suggestionText) { // Added suggestionText
    // This is the System Instruction for the model
    const systemPrompt = `You are an expert personalized outreach writer. Your goal is to draft a professional email based on the user's profile information (their resume summary) and the LinkedIn profile details of the recipient.
        
        Instructions:
        1. **Output Format:** You MUST output the Subject first, followed by a separator line, and then the Email Body.
           Format: [Subject Line]\\n\\n---\\n\\n[Email Body]
        2. **Length:** The email body must be approximately **${maxWordCount} words long**.
        3. **Tone:** Adjust the tone based on Humor (1=Serious, 10=Very Funny), Empathy (1=Transactional, 10=Warm/Understanding), Straightforwardness (1=Wander, 10=Direct/Concise), and Uniqueness (1=Standard, 10=Highly Creative/Original).
        4. **Personalization:** Use the Personalization score (1=General, 10=Deep Dive) to determine how many specific details from the LinkedIn profile (headline, experience, company) you must reference.
        5. **Role/Company:** The user is applying for "${targetRole}".
        6. **User Background:** The user's core resume/background is: "${resumeText}". Integrate this naturally.
        7. **Content:** Keep the email concise, professional, and ready-to-send. The call-to-action MUST be a request for a quick chat or a resume review/reference if the resume looks promising. Do not include a signature in your final output.
        
        ${suggestionText ? `8. **ITERATION REQUEST:** The user has provided feedback for this iteration: "${suggestionText}". Incorporate this feedback precisely into the new email draft.` : ''}

        ---
        
        **STRICT STYLE GUIDE (MANDATORY)**
        
        A. **Tone & Style:** The writing must be **conversational yet professional**, feeling **engaging, warm, and human** ("homzi"). The email must be **confident and polished**, avoiding fluff. **To deliver that high-quality, witty style, when the Humor score is six or higher, you MUST prioritize sharp wit, highly creative observations, and sophisticated, professional humor that stands out immediately.** The goal is to impress the recipient enough to call for an interview.
        
        B. **Strict Phrasing Bans:** You MUST **NOT** use the following phrases or their equivalents under any circumstances:
        ❌ "I am writing to express"
        ❌ "Thrilled about the opportunity"
        ❌ "I am thrilled"
        ❌ "I’m" (Avoid contractions of 'I am')
        ❌ Never start the email body with "I am".

        C. **Numerical Restrictions:** You MUST NOT use any numerical digits (0-9) in the email subject or body. Write out all numbers in word proliferation (e.g., 'five', 'three hundred').

        ---
        
        **EXCELLENT EMAIL REFERENCE (MODEL STYLE)**
        
        This is an example of the desired witty, confident, and direct tone. Use this as a benchmark for quality and structure, but remember to strictly adhere to the Phrasing Bans (B) and Numerical Restrictions (C) even if the example uses a contraction:
        
        Subject: Smarter Software for Introhive
        
        Body:
        Hi [Recipient Name],
        As Senior Director of Software Engineering at [Recipient's Company], I am guessing your inbox sees more cover letters than a coffee shop sees lattes — so here is a straight one: I want to join your team.
        I have balanced code and customer expectations at [Previous Company], and before that, built software at [Other Companies] that people actually enjoyed using. Clean code is great, but building technology that solves real problems (and does not collect dust) is what I do best.
        I am aiming for the [Target Role] and would love your take on whether my resume fits the bill. If it does, a referral from you would mean the world.
        Worst case: this email gave you a chuckle. Best case: I am helping your team ship smarter software at [Recipient's Company].
        
        ---

        Recipient Profile Data to Reference:
        Name: ${profile.name}
        Headline: ${profile.headline}
        About Section: ${profile.about}
        Top Experience: ${profile.experience.map(e => `${e.title} at ${e.company} (${e.dateRange})`).join('; ')}
        
        Parameters:
        Humor: ${humor}/10
        Personalization: ${personalize}/10
        Empathy: ${empathy}/10
        Straightforwardness: ${straightforward}/10
        Uniqueness: ${uniqueness}/10
        Word Count Target: ${maxWordCount}
    `;

    // The User Query simply asks the model to execute the system prompt
    return {
        systemPrompt: systemPrompt,
        userQuery: "Draft the complete email (Subject and Body) in the requested format now, starting with the Subject line."
    };
}

/** Parses the AI output to separate Subject and Body. */
function parseEmailOutput(text) {
    const parts = text.split('\n\n---\n\n');
    if (parts.length === 2) {
        return {
            subject: parts[0].trim().replace(/^Subject: /i, ''), // Clean up common "Subject: " prefix
            body: parts[1].trim()
        };
    }
    // Fallback if parsing fails
    return {
        subject: "Generated Outreach Email",
        body: text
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
            setStatus("Success: Email generated successfully. Review and copy.", 'success');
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

/** Main generation logic (used by both Load and Re-Generate) */
async function runGeneration(profile, targetRole, isRegenerate = false) {
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
        setStatus("Error: Please enter your Gemini API Key first.", 'error');
        return;
    }

    const maxWordCount = maxWordCountInput.value.trim() || '150';
    const humor = humorSlider.value;
    const personalize = personalizeSlider.value;
    const empathy = empathySlider.value;
    const straightforward = straightforwardSlider.value; 
    const uniqueness = uniquenessSlider.value; 
    const resumeText = resumeTextarea.value.trim();
    const suggestionText = suggestionInput.value.trim(); // Get suggestion text

    if (!resumeText || resumeSelect.value === 'default') {
        setStatus("Error: Please paste and save your resume summary text before generating.", 'error');
        return;
    }

    // Set UI state for generating
    regenerateBtn.disabled = true;
    loadBtn.disabled = true;

    // Use stored profile data if regenerating
    const currentProfile = isRegenerate ? lastProfileData : profile;

    // 3. Generate prompt and fetch email - PASS suggestionText
    const { systemPrompt, userQuery } = generatePrompt(currentProfile, targetRole, humor, personalize, empathy, straightforward, uniqueness, resumeText, maxWordCount, suggestionText);
    
    const rawEmailOutput = await fetchEmailFromAI(systemPrompt, userQuery, apiKey);

    // Set UI state back
    loadBtn.disabled = false;
    
    if (rawEmailOutput) {
        const { subject, body } = parseEmailOutput(rawEmailOutput);
        
        subjectOutput.value = subject;
        bodyOutput.value = body.trim() + '\n\n---\n[Your Name & Contact Info]'; // Add standard signature placeholder
        
        suggestionInput.value = ''; // Clear suggestion box after use
        regenerateBtn.disabled = false;
    } else {
        subjectOutput.value = '';
        bodyOutput.value = '';
        regenerateBtn.disabled = false; // Allow re-attempt
    }
}


loadBtn.onclick = async () => {
    // 1. Get initial inputs
    lastTargetRole = document.getElementById('target-role').value || 'a potential role';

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
            
            // Store profile data globally for regeneration
            lastProfileData = resp.profile;
            
            setStatus(`Processing: Profile for ${resp.profile.name} loaded. Sending to AI...`, 'info');
            
            await runGeneration(lastProfileData, lastTargetRole, false);
        });
    } catch (e) {
        setStatus(`Error: Script execution failed: ${e.message}`, 'error');
        console.error(e);
    }
};

regenerateBtn.onclick = async () => {
    if (!lastProfileData) {
        setStatus("Error: Please load a profile first.", 'error');
        return;
    }
    // Re-use last saved profile and target role
    await runGeneration(lastProfileData, lastTargetRole, true);
};

// --- New Copy Handlers ---

/** Universal copy function */
function copyText(textarea, button) {
    try {
        textarea.select();
        document.execCommand('copy');
        button.innerText = "COPIED!";
        setTimeout(() => {
            if (button.id === 'copy-subject-btn') {
                button.innerText = "Copy Subject";
            } else if (button.id === 'copy-body-btn') {
                button.innerText = "Copy Email Body";
            }
        }, 1500);
        setStatus(`Success: ${button.innerText} copied to clipboard.`, 'success');
    } catch (err) {
        console.error('Failed to copy text:', err);
        setStatus("Action Failed: Manual copy required.", 'error');
    }
}

copySubjectBtn.onclick = () => copyText(subjectOutput, copySubjectBtn);
copyBodyBtn.onclick = () => copyText(bodyOutput, copyBodyBtn);

downloadBtn.onclick = () => {
  const subject = subjectOutput.value.trim();
  const body = bodyOutput.value.trim();
  
  if (!subject && !body) {
      setStatus("Error: Nothing to download.", 'error');
      return;
  }
  
  const fileContent = `Subject: ${subject}\n\n${body}`;
  
  const blob = new Blob([fileContent], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ai_outreach_email.txt';
  a.click();
  URL.revokeObjectURL(url);
};