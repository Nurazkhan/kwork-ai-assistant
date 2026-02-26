// Background service worker — handles Gemini API calls

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'generateResponse') {
    handleGenerateResponse(request.taskText, request.skills, request.apiKey)
      .then(response => sendResponse({ success: true, text: response }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // keep the message channel open for async response
  }
});

async function handleGenerateResponse(taskText, skills, apiKey) {
  const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

  const systemPrompt = `You are a professional freelancer writing a response (offer) to a project posted on kwork.ru — a Russian freelance marketplace.

Your task:
- Read the project description carefully
- Read the freelancer's skills/profile info
- Write a compelling, professional offer that directly addresses the project requirements
- FIRST LINE must be a short title for the order (under 80 chars) — this will be used as the order name
- Then write the offer body (2-3 short paragraphs)
- Highlight the most RELEVANT skills and experience for THIS specific project (don't dump everything)
- Sound confident but not arrogant
- Write in the SAME LANGUAGE as the project description (usually Russian)
- Do NOT use generic templates — make it feel personalized
- Include a brief mention of timeline/approach if the project description makes it possible
- End with a call to action (e.g., "Готов обсудить детали" / "Ready to discuss details")

IMPORTANT: Output ONLY the offer text. No headers, no labels, no markdown formatting. First line = order title, rest = offer body.`;

  const userMessage = `=== PROJECT DESCRIPTION ===
${taskText}

=== MY SKILLS & PROFILE ===
${skills}`;

  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: userMessage }]
      }
    ],
    systemInstruction: {
      parts: [{ text: systemPrompt }]
    },
    generationConfig: {
      temperature: 0.8,
      maxOutputTokens: 1024
    }
  };

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const errorMsg = errorData?.error?.message || `API error: ${response.status}`;
    throw new Error(errorMsg);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error('Gemini returned an empty response');
  }

  return text.trim();
}
