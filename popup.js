const generateBtn = document.getElementById('generateBtn');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const roleInput = document.getElementById('role');
const funnyLevelInput = document.getElementById('funnyLevel');
const personalizationInput = document.getElementById('personalization');
const resumeTextarea = document.getElementById('resumeText');
const generatedEmailTextarea = document.getElementById('generatedEmail');
const statusDiv = document.getElementById('status');
const apiKeyInput = document.getElementById('apiKey');
const saveApiKeyBtn = document.getElementById('saveApiKeyBtn');
const mainUI = document.getElementById('main-ui');
const apiKeySetup = document.getElementById('api-key-setup');

const API_MODEL = "gemini-2.5-flash-preview-05-20";

// Load saved resume text and API key from local storage
async function loadSavedData() {
  const data = await chrome.storage.local.get(['resumeText', 'apiKey']);
  if (data.resumeText) {
    resumeTextarea.value = data.resumeText;
  }
  if (data.apiKey) {
    apiKeyInput.value = data.apiKey;
    apiKeySetup.style.display = 'none';
    mainUI.style.display = 'block';
  } else {
    apiKeySetup.style.display = 'block';
    mainUI.style.display = 'none';
  }
}

// Save resume text to local storage on input change
resumeTextarea.addEventListener('input', () => {
  chrome.storage.local.set({ resumeText: resumeTextarea.value });
});

// Save API key
saveApiKeyBtn.addEventListener('click', () => {
  const apiKey = apiKeyInput.value.trim();
  if (apiKey) {
    chrome.storage.local.set({ apiKey: apiKey }, () => {
      alert('API Key saved successfully!');
      apiKeySetup.style.display = 'none';
      mainUI.style.display = 'block';
    });
  } else {
    alert('Please enter a valid API Key.');
  }
});

loadSavedData();

generateBtn.onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const apiKey = (await chrome.storage.local.get('apiKey')).apiKey;
  
  if (!apiKey) {
    statusDiv.innerText = "Please enter your API Key first.";
    return;
  }

  if (!tab || !tab.url.includes("linkedin.com/in/")) {
    statusDiv.innerText = "Please navigate to a LinkedIn profile page first.";
    return;
  }
  
  statusDiv.innerText = "Extracting profile data...";
  generateBtn.disabled = true;

  // Execute content script and get profile data
  chrome.scripting.executeScript(
    {
      target: { tabId: tab.id },
      files: ['content_script.js']
    },
    () => {
      chrome.tabs.sendMessage(tab.id, 'EXTRACT_PROFILE', async (response) => {
        if (!response || !response.profile) {
          statusDiv.innerText = "Failed to extract profile data. Make sure you're on a LinkedIn profile page.";
          generateBtn.disabled = false;
          return;
        }
        
        const profile = response.profile;
        const funnyLevel = funnyLevelInput.value;
        const personalization = personalizationInput.value === '1' ? 'high' : 'low';
        const role = roleInput.value;
        const userResumeText = resumeTextarea.value;

        statusDiv.innerText = `Generating email for ${profile.name}...`;

        // Construct a detailed prompt for the LLM
        const prompt = `
        You are an expert copywriter specializing in direct and highly personalized professional outreach emails.
        
        TASK: Write a short, personalized outreach email to a hiring manager or relevant contact on LinkedIn.
        
        YOUR ROLE: Write as a job seeker named Konark Dave.
        
        CONTEXT:
        - Recipient Name: ${profile.name || "a recruiter"}
        - Recipient Headline: ${profile.headline || "N/A"}
        - Recipient About Section: ${profile.about || "N/A"}
        - Recipient Top Experience: ${JSON.stringify(profile.experience)}
        - Your Target Role: ${role}
        - Your Resume/Highlights: ${userResumeText}
        
        INSTRUCTIONS & CONSTRAINTS:
        1.  **Personalization Level:** The personalization level is ${personalization}. A high level means you should use specific details from the profile (like experience, headline, or about section) to show you've read it. A low level means you should keep the message more general, but still professional.
        2.  **Funny Level:** The tone should be on a scale of 1 to 10, where 1 is very serious and 10 is very funny and direct. The user has set the funny level to ${funnyLevel}.
        3.  **Core Content:** Integrate the 'Your Resume/Highlights' text naturally into the email body.
        4.  **Closing:** End with a clear call to action, like asking for a quick look at the resume or a referral.
        5.  **Format:** Output only the email text. Do not include any preambles like "Subject:", just the full body. Do not use markdown.
        `;

        try {
          const payload = {
            contents: [{ parts: [{ text: prompt }] }],
            systemInstruction: { parts: [{ text: "You are a helpful assistant for writing professional emails." }] },
            tools: [{ "google_search": {} }],
          };
          
          const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${API_MODEL}:generateContent?key=${apiKey}`;
          
          const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          
          const result = await response.json();
          const generatedText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
          
          if (generatedText) {
            const subject = `Subject: ${role.trim() ? `Inquiry about the ${role}` : "Job Inquiry"}`;
            generatedEmailTextarea.value = `${subject}\n\n${generatedText}`;
            statusDiv.innerText = "Email generated successfully!";
          } else {
            statusDiv.innerText = "Error: Could not generate email. The API response was empty.";
          }
        } catch (error) {
          console.error("API call failed:", error);
          statusDiv.innerText = "Error: Failed to connect to the AI service. Check your API key and try again.";
        } finally {
          generateBtn.disabled = false;
        }
      });
    }
  );
};

copyBtn.onclick = async () => {
  try {
    const textToCopy = generatedEmailTextarea.value;
    if (textToCopy) {
      await navigator.clipboard.writeText(textToCopy);
      copyBtn.innerText = "Copied!";
    }
  } catch (err) {
    console.error('Failed to copy text:', err);
    copyBtn.innerText = "Failed to copy";
  }
  setTimeout(() => { copyBtn.innerText = "Copy"; }, 1000);
};

downloadBtn.onclick = () => {
  const emailText = generatedEmailTextarea.value;
  if (!emailText) return;
  const blob = new Blob([emailText], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'linkedin_email.txt';
  a.click();
  URL.revokeObjectURL(url);
};
