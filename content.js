// Content script — injected into kwork.ru/projects/* and kwork.ru/new_offer* pages
// Handles extracting task text and filling the response form fields

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'extractTask') {
        const taskData = extractTaskData();
        sendResponse(taskData);
    } else if (request.action === 'fillResponse') {
        const result = fillResponseFields(request.text);
        sendResponse(result);
    }
    return true;
});

function isNewOfferPage() {
    return window.location.pathname.includes('/new_offer');
}

function isProjectViewPage() {
    return window.location.pathname.includes('/projects/') && window.location.pathname.includes('/view');
}

function extractTaskData() {
    try {
        // On /new_offer page, the project info is usually embedded in the page
        // On /projects/xxx/view, it's the main content

        // --- Project Title ---
        const titleSelectors = [
            '.wants-card__header-title',
            '.wants-card__header h1',
            '.project-page__title',
            '.page-content h1',
            'h1',
            '.want-card__title',
            '.wants-card__title'
        ];
        const title = getTextFromSelectors(titleSelectors);

        // --- Project Description ---
        const descriptionSelectors = [
            '.wants-card__description-text',
            '.breakwords',
            '.wants-card__description .breakwords',
            '.wants-card__description',
            '.f14.lh22.breakwords',
            '[class*="description"] .breakwords',
            '.page-content .breakwords',
            '.want-card__description',
            '.project-page__description'
        ];
        const description = getTextFromSelectors(descriptionSelectors);

        // --- Budget ---
        const budgetSelectors = [
            '.wants-card__header-price .wants-card__price',
            '.wants-card__header-price',
            '.wants-card__price',
            '[class*="price"]',
            '.want-card__price'
        ];
        const budget = getTextFromSelectors(budgetSelectors);

        // --- Deadline ---
        const deadlineSelectors = [
            '.wants-card__description-params .params__value',
            '.wants-card__description-params',
            '[class*="deadline"]',
            '.want-card__deadline'
        ];
        const deadline = getTextFromSelectors(deadlineSelectors);

        // --- Category ---
        const categorySelectors = [
            '.wants-card__header-category a',
            '.wants-card__header-category',
            '.breadcrumbs a:last-child',
            '.want-card__category'
        ];
        const category = getTextFromSelectors(categorySelectors);

        // Build a comprehensive text summary
        let taskText = '';

        if (title) taskText += `Название проекта: ${title}\n`;
        if (category) taskText += `Категория: ${category}\n`;
        if (budget) taskText += `Бюджет: ${budget}\n`;
        if (deadline) taskText += `Срок: ${deadline}\n`;
        if (description) taskText += `\nОписание:\n${description}`;

        // Fallback: if selectors didn't work, grab visible text from main content area
        if (!taskText.trim()) {
            const mainContent = document.querySelector('.page-content') ||
                document.querySelector('.wants-card') ||
                document.querySelector('.want-card') ||
                document.querySelector('main') ||
                document.querySelector('#app');
            if (mainContent) {
                taskText = mainContent.innerText.substring(0, 3000);
            }
        }

        return {
            success: !!taskText.trim(),
            taskText: taskText.trim() || 'Could not extract task text from the page',
            title: title || ''
        };
    } catch (error) {
        return {
            success: false,
            taskText: '',
            title: '',
            error: error.message
        };
    }
}

function getTextFromSelectors(selectors) {
    for (const selector of selectors) {
        try {
            const element = document.querySelector(selector);
            if (element) {
                const text = element.innerText?.trim();
                if (text) return text;
            }
        } catch (e) {
            // selector might be invalid, continue
        }
    }
    return '';
}

function fillResponseFields(text) {
    try {
        const results = { textarea: false, title: false };

        // ============ 1. Fill the order name / title input ============
        const titleSelectors = [
            'input[name="name"]',
            'input[name="title"]',
            'input[name="offer_name"]',
            'input[name="order_name"]',
            'input.js-offer-name',
            'input[placeholder*="назван"]',
            'input[placeholder*="Назван"]',
            'input[placeholder*="заголов"]',
            'input[placeholder*="Заголов"]',
            '.offer-form input[type="text"]',
            'form input[type="text"]:first-of-type',
            'input.form-control:first-of-type'
        ];

        for (const selector of titleSelectors) {
            const input = document.querySelector(selector);
            if (input && input.type === 'text') {
                // Extract a short title from the generated text (first line or first sentence)
                const shortTitle = extractTitle(text);
                setInputValue(input, shortTitle);
                results.title = true;
                break;
            }
        }

        // ============ 2. Fill the main textarea (description / offer text) ============
        const textareaSelectors = [
            'textarea[name="description"]',
            'textarea[name="text"]',
            'textarea[name="offer_description"]',
            'textarea[name="message"]',
            'textarea.js-offer-description',
            'textarea.offers-form__textarea',
            '.offer-form textarea',
            '.js-wants-offer-form textarea',
            'form textarea',
            'textarea'
        ];

        for (const selector of textareaSelectors) {
            const textarea = document.querySelector(selector);
            if (textarea) {
                setInputValue(textarea, text);

                // Auto-resize textarea if needed
                textarea.style.height = 'auto';
                textarea.style.height = textarea.scrollHeight + 'px';

                results.textarea = true;
                break;
            }
        }

        // Fallback: try contenteditable divs for textarea
        if (!results.textarea) {
            const editableSelectors = [
                '[contenteditable="true"]',
                '.ql-editor',
                '[role="textbox"]'
            ];

            for (const selector of editableSelectors) {
                const editable = document.querySelector(selector);
                if (editable) {
                    editable.innerHTML = text.replace(/\n/g, '<br>');
                    editable.dispatchEvent(new Event('input', { bubbles: true }));
                    results.textarea = true;
                    break;
                }
            }
        }

        if (results.textarea || results.title) {
            return {
                success: true,
                filledTextarea: results.textarea,
                filledTitle: results.title
            };
        }

        return { success: false, error: 'Could not find form fields on the page' };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

/**
 * Set value on an input/textarea and dispatch all necessary events
 * so that framework-driven forms (Vue, React, etc.) pick up the change.
 */
function setInputValue(element, value) {
    // Use native setter to bypass any framework getters
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype, 'value'
    )?.set || Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype, 'value'
    )?.set;

    if (nativeInputValueSetter) {
        nativeInputValueSetter.call(element, value);
    } else {
        element.value = value;
    }

    // Dispatch a comprehensive set of events
    element.dispatchEvent(new Event('focus', { bubbles: true }));
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    element.dispatchEvent(new Event('keyup', { bubbles: true }));
    element.dispatchEvent(new Event('blur', { bubbles: true }));

    // Focus and place cursor at end
    element.focus();
    if (element.setSelectionRange) {
        element.setSelectionRange(value.length, value.length);
    }
}

/**
 * Extract a short title from the generated response text.
 * Takes the first sentence or first line, whichever is shorter.
 */
function extractTitle(fullText) {
    // First line
    const firstLine = fullText.split('\n')[0].trim();

    // First sentence (up to first period, exclamation, or question mark)
    const sentenceMatch = fullText.match(/^[^.!?]+[.!?]/);
    const firstSentence = sentenceMatch ? sentenceMatch[0].trim() : firstLine;

    // Use whichever is shorter, capped at 80 chars
    let title = firstSentence.length < firstLine.length ? firstSentence : firstLine;
    if (title.length > 80) {
        title = title.substring(0, 77) + '...';
    }

    return title;
}
