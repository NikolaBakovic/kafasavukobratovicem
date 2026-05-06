const suggestedQuestions = [
    'Kako biste danas objasnili ZMP teoriju srednjoškolcu?',
    'Zašto su egzoskeleti iz 1974. bili toliko važni za rehabilitacionu robotiku?',
    'Kako mladi inženjeri u Srbiji mogu da nastave tradiciju Beogradske škole robotike?'
];

const THINKING_MESSAGE = 'Profesor Vukobratović razmišlja...';
const MAX_QUESTION_LENGTH = 150;
const TYPING_SPEED = 30;

const { appendCta, applyImageFallback, createStars, prefersReducedMotion, setThinkingState, showElement, typeText } = window.KafaApp;

const vukobratovicImg = document.getElementById('vukobratovic-img');
const questionArea = document.getElementById('question-area');
const answerArea = document.getElementById('answer-area');
const questionsListDiv = document.getElementById('questions-list');
const backButton = document.getElementById('back-to-questions');
const formElement = document.getElementById('custom-question-form');
const starsContainer = document.querySelector('.stars-container');
const customQuestionInput = document.getElementById('custom-question');
const submitQuestionButton = document.getElementById('submit-question');
const formStatus = document.getElementById('form-status');
const questionCounter = document.getElementById('question-counter');
const suggestionsPanel = document.querySelector('.suggestions-panel');

let cancelTyping = () => {};
let imageShakeTimeout = 0;
let revealTimeout = 0;

function clearPendingWork() {
    cancelTyping();
    cancelTyping = () => {};

    window.clearTimeout(imageShakeTimeout);
    window.clearTimeout(revealTimeout);
    vukobratovicImg.classList.remove('image-shake');
}

function animatePortrait() {
    if (prefersReducedMotion()) {
        return;
    }

    vukobratovicImg.classList.add('image-shake');
    window.clearTimeout(imageShakeTimeout);
    imageShakeTimeout = window.setTimeout(() => {
        vukobratovicImg.classList.remove('image-shake');
    }, 800);
}

function setFormStatus(message, isError = false) {
    formStatus.textContent = message;
    formStatus.classList.toggle('is-error', isError);
}

function updateCharacterCounter() {
    questionCounter.textContent = `${customQuestionInput.value.length} / ${MAX_QUESTION_LENGTH}`;
}

function shakeInput() {
    customQuestionInput.classList.add('input-shake');
    window.setTimeout(() => {
        customQuestionInput.classList.remove('input-shake');
    }, 400);
}

function populateSuggestedQuestions() {
    questionsListDiv.textContent = '';

    suggestedQuestions.forEach((question) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = question;
        button.addEventListener('click', () => {
            customQuestionInput.value = question;
            updateCharacterCounter();
            setFormStatus('');
            customQuestionInput.focus();
        });
        questionsListDiv.appendChild(button);
    });

    suggestionsPanel.style.display = suggestedQuestions.length ? 'block' : 'none';
    questionsListDiv.style.display = suggestedQuestions.length ? 'grid' : 'none';
}

async function requestAnswer(question) {
    const response = await fetch('/api/ask', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ question })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || 'Došlo je do greške. Molimo pokušajte ponovo.');
    }

    if (typeof data.answer !== 'string' || !data.answer.trim()) {
        throw new Error('Odgovor nije stigao u očekivanom formatu.');
    }

    return data;
}

function beginThinkingState() {
    clearPendingWork();
    setFormStatus('Pitanje se obrađuje...');
    formElement.style.display = 'none';
    suggestionsPanel.style.display = 'none';
    answerArea.style.display = 'none';
    backButton.style.display = 'none';
    setThinkingState(questionArea, THINKING_MESSAGE);
    showElement(questionArea);
    animatePortrait();
}

function restoreFormView() {
    questionArea.textContent = '';
    questionArea.classList.remove('visible');
    questionArea.style.display = 'none';
    answerArea.textContent = '';
    answerArea.classList.remove('visible');
    answerArea.style.display = 'none';
    backButton.classList.remove('visible');
    backButton.style.display = 'none';
    formElement.style.display = 'block';
    suggestionsPanel.style.display = suggestedQuestions.length ? 'block' : 'none';
}

function displayCustomAnswer(question, answer, cta = window.KafaApp.SITE_CTA) {
    const revealDelay = prefersReducedMotion() ? 0 : 700;

    clearPendingWork();
    animatePortrait();

    revealTimeout = window.setTimeout(() => {
        questionArea.textContent = question;
        answerArea.style.display = 'block';
        showElement(answerArea);

        cancelTyping = typeText(answer, answerArea, {
            speed: TYPING_SPEED,
            onComplete: () => {
                appendCta(answerArea, cta);
                showElement(backButton, 'inline-flex');
            }
        });
    }, revealDelay);
}

async function askCustomQuestion() {
    const question = customQuestionInput.value.trim();

    if (!question) {
        setFormStatus('Unesite pitanje iz robotike ili primenjene mehanike.', true);
        shakeInput();
        return;
    }

    if (window.location.protocol === 'file:') {
        setFormStatus('Pokrenite projekat preko `npm start` da biste bezbedno slali prilagođena pitanja.', true);
        return;
    }

    submitQuestionButton.disabled = true;
    const originalButtonText = submitQuestionButton.textContent;
    submitQuestionButton.textContent = 'Obrađujem...';

    beginThinkingState();

    try {
        const payload = await requestAnswer(question);
        displayCustomAnswer(question, payload.answer, payload.cta);
        customQuestionInput.value = '';
        updateCharacterCounter();
        setFormStatus('');
    } catch (error) {
        restoreFormView();
        setFormStatus(error.message, true);
        shakeInput();
        customQuestionInput.focus();
    } finally {
        submitQuestionButton.disabled = false;
        submitQuestionButton.textContent = originalButtonText;
        vukobratovicImg.classList.remove('image-shake');
    }
}

backButton.addEventListener('click', () => {
    window.location.href = 'index.html';
});

submitQuestionButton.addEventListener('click', askCustomQuestion);

customQuestionInput.addEventListener('input', () => {
    updateCharacterCounter();
    setFormStatus('');
});

customQuestionInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        askCustomQuestion();
    }
});

document.addEventListener('DOMContentLoaded', () => {
    applyImageFallback(vukobratovicImg);
    populateSuggestedQuestions();
    createStars(starsContainer);
    updateCharacterCounter();

    if (window.location.protocol === 'file:') {
        setFormStatus('Prilagođena pitanja rade preko lokalnog servera. Pokrenite `npm start`.', true);
    }
});

window.addEventListener('beforeunload', clearPendingWork);
