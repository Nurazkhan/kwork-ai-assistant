// Popup script — manages UI state and communicates with content/background scripts

document.addEventListener('DOMContentLoaded', () => {
    // ============ Elements ============
    const tabs = document.querySelectorAll('.tab');
    const tabContents = document.querySelectorAll('.tab-content');

    const btnGenerate = document.getElementById('btnGenerate');
    const taskPreview = document.getElementById('taskPreview');
    const resultArea = document.getElementById('resultArea');
    const resultText = document.getElementById('resultText');
    const btnCopy = document.getElementById('btnCopy');
    const statusArea = document.getElementById('statusArea');
    const statusIcon = document.getElementById('statusIcon');
    const statusText = document.getElementById('statusText');

    const apiKeyInput = document.getElementById('apiKey');
    const toggleApiKey = document.getElementById('toggleApiKey');
    const skillsInput = document.getElementById('skills');
    const skillsCount = document.getElementById('skillsCount');
    const btnSave = document.getElementById('btnSave');
    const saveStatus = document.getElementById('saveStatus');

    // ============ Tabs ============
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.tab;
            tabs.forEach(t => t.classList.remove('tab--active'));
            tabContents.forEach(tc => tc.classList.remove('tab-content--active'));
            tab.classList.add('tab--active');
            document.getElementById(`tab-${target}`).classList.add('tab-content--active');
        });
    });

    // ============ Load Saved Settings ============
    chrome.storage.local.get(['apiKey', 'skills'], (data) => {
        if (data.apiKey) apiKeyInput.value = data.apiKey;
        if (data.skills) {
            skillsInput.value = data.skills;
            skillsCount.textContent = data.skills.length;
        }
    });

    // ============ Toggle API Key Visibility ============
    toggleApiKey.addEventListener('click', () => {
        apiKeyInput.type = apiKeyInput.type === 'password' ? 'text' : 'password';
    });

    // ============ Skills Counter ============
    skillsInput.addEventListener('input', () => {
        skillsCount.textContent = skillsInput.value.length;
    });

    // ============ Save Settings ============
    btnSave.addEventListener('click', () => {
        chrome.storage.local.set({
            apiKey: apiKeyInput.value.trim(),
            skills: skillsInput.value.trim()
        }, () => {
            saveStatus.style.display = 'block';
            setTimeout(() => {
                saveStatus.style.display = 'none';
            }, 2000);
        });
    });

    // ============ Copy Result ============
    btnCopy.addEventListener('click', () => {
        navigator.clipboard.writeText(resultText.textContent).then(() => {
            btnCopy.innerHTML = '<span style="font-size:12px;color:var(--success);">✓</span>';
            setTimeout(() => {
                btnCopy.innerHTML = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="4" y="4" width="8" height="8" rx="1.5" stroke="currentColor" stroke-width="1.3"/><path d="M10 4V3C10 2.44772 9.55228 2 9 2H3C2.44772 2 2 2.44772 2 3V9C2 9.55228 2.44772 10 3 10H4" stroke="currentColor" stroke-width="1.3"/></svg>';
            }, 1500);
        });
    });

    // ============ Generate ============
    btnGenerate.addEventListener('click', async () => {
        // Check for API key and skills
        const settings = await new Promise(resolve => {
            chrome.storage.local.get(['apiKey', 'skills'], resolve);
        });

        if (!settings.apiKey) {
            showStatus('error', '🔑', 'Please set your Gemini API key in Settings tab first');
            return;
        }

        if (!settings.skills || settings.skills.trim().length < 10) {
            showStatus('error', '📝', 'Please add your skills in Settings tab (at least 10 characters)');
            return;
        }

        // Get the active tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (!tab || !tab.url || (!tab.url.includes('kwork.ru/projects') && !tab.url.includes('kwork.ru/new_offer'))) {
            showStatus('error', '🌐', 'Please open a Kwork project or offer page (kwork.ru/new_offer?project=...)');
            return;
        }

        // Start loading
        setLoading(true);
        hideStatus();
        resultArea.style.display = 'none';

        try {
            // Ensure content script is injected
            await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
            }).catch(() => { /* already injected */ });

            // Extract task text from the page
            showStatus('info', '🔍', 'Reading project description...');

            const taskData = await new Promise((resolve, reject) => {
                chrome.tabs.sendMessage(tab.id, { action: 'extractTask' }, (response) => {
                    if (chrome.runtime.lastError) {
                        reject(new Error('Could not connect to the page. Try refreshing it.'));
                    } else {
                        resolve(response);
                    }
                });
            });

            if (!taskData || !taskData.success) {
                throw new Error(taskData?.error || 'Could not extract task text. Make sure you are on a project view page.');
            }

            // Show task preview
            updateTaskPreview(taskData.title, taskData.taskText);

            // Generate response via background script
            showStatus('info', '🤖', 'Generating response with Gemini AI...');

            const result = await new Promise((resolve, reject) => {
                chrome.runtime.sendMessage({
                    action: 'generateResponse',
                    taskText: taskData.taskText,
                    skills: settings.skills,
                    apiKey: settings.apiKey
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        reject(new Error('Background script error'));
                    } else {
                        resolve(response);
                    }
                });
            });

            if (!result || !result.success) {
                throw new Error(result?.error || 'Failed to generate response');
            }

            // Show the generated text
            resultText.textContent = result.text;
            resultArea.style.display = 'block';

            // Fill the textarea on the page
            showStatus('info', '✏️', 'Filling response textarea...');

            const fillResult = await new Promise((resolve, reject) => {
                chrome.tabs.sendMessage(tab.id, { action: 'fillResponse', text: result.text }, (response) => {
                    if (chrome.runtime.lastError) {
                        resolve({ success: false, error: 'Could not connect to page' });
                    } else {
                        resolve(response);
                    }
                });
            });

            if (fillResult && fillResult.success) {
                const filled = [];
                if (fillResult.filledTitle) filled.push('order name');
                if (fillResult.filledTextarea) filled.push('description');
                showStatus('success', '✅', `Done! Filled: ${filled.join(' + ') || 'fields'}. Review and submit.`);
            } else {
                showStatus('success', '✅', 'Response generated! Auto-fill failed — copy from above and paste manually.');
            }

        } catch (error) {
            showStatus('error', '❌', error.message);
        } finally {
            setLoading(false);
        }
    });

    // ============ Helpers ============
    function setLoading(loading) {
        btnGenerate.disabled = loading;
        btnGenerate.classList.toggle('btn--loading', loading);
    }

    function showStatus(type, icon, text) {
        statusArea.style.display = 'flex';
        statusArea.className = `status status--${type}`;
        statusIcon.textContent = icon;
        statusText.textContent = text;
    }

    function hideStatus() {
        statusArea.style.display = 'none';
    }

    function updateTaskPreview(title, text) {
        const truncated = text.length > 200 ? text.substring(0, 200) + '...' : text;
        taskPreview.innerHTML = `
      <div style="width:100%">
        ${title ? `<div class="task-preview__title">${escapeHtml(title)}</div>` : ''}
        <div class="task-preview__desc">${escapeHtml(truncated)}</div>
      </div>
    `;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
});
