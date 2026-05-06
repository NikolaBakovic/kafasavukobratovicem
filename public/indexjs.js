const questionsAndAnswers = [
    {
        q: 'Šta su Vukobratovićevi dani robotike i kada se održavaju 2026?',
        a: 'To je mesto gde budućnost počinje za decu i mlade koji ulaze u svet robotike. Vukobratovićevi dani robotike 2026 održaće se 6. i 7. novembra u Sava Centru u Beogradu. Manifestacija okuplja škole, kompanije, roditelje i mlade talente kroz radionice, takmičenja i predavanja, a organizuju je Dečiji inovacioni centar uz akademsko partnerstvo Elektrotehničkog fakulteta Univerziteta u Beogradu.',
        cta: window.KafaApp.SITE_CTA
    },
    {
        q: 'Kakva će biti budućnost sveta, Miomire?',
        a: 'Ja mogu da vam ponudim samo povratak u budućnost. Roboti su počeli da hodaju još 1969. godine u mojoj beogradskoj laboratoriji, a najveće promene tek dolaze kada mehanika, upravljanje i programiranje zaista počnu da rade kao jedna celina.'
    },
    {
        q: 'Šta je najteža stvar na svetu za čoveka?',
        a: 'Za čoveka ništa nije teško kada ima volju, ali znam šta jeste za robota. Najteži zadatak je da se kreće, sačuva ravnotežu i reaguje na nepredvidiv svet bez pada. Upravo zbog toga je tačka nultog momenta postala temelj stabilnog hoda humanoidnih robota.'
    },
    {
        q: 'Na šta ste najviše ponosni, Vukobratoviću?',
        a: 'Najviše sam ponosan na to što je moja teorija dala ozbiljan doprinos stabilnom kretanju humanoidnih robota i što je Beogradska škola robotike pokazala da vrhunske ideje mogu da nastanu i ovde, uz istrajnost i dobru naučnu disciplinu.'
    },
    {
        q: 'Koji su najveći izumi Beogradske škole robotike?',
        a: 'Niste čuli za aktivni egzoskelet? U laboratoriji za robotiku Instituta Mihajlo Pupin 1969. godine napravljen je prvi veštački korak sa aktivnim egzoskeletom. Pravi prototipi nastali su 1974. godine kao uređaji sa elektropneumatskim i elektromehaničkim pogonima za pomoć nepokretnim pacijentima. Nekoliko godina kasnije razvijen je i industrijski robot za primenu u proizvodnji, a kasniji radovi otvorili su put novim aktivnim skeletima i ortopedskim pomagalima.'
    },
    {
        q: 'Kako možemo da podržimo vaše ideje danas, gospodine Miomire?',
        a: 'Podržite mlade inženjere, radionice robotike i domaće programe koji spajaju mašinstvo, elektroniku i programiranje. Tako se ne čuva samo istorija, već se stvara i nova generacija ljudi koja će dalje razvijati ono što je Beogradska škola robotike započela.',
        cta: window.KafaApp.SITE_CTA
    }
];

const THINKING_MESSAGE = 'Profesor Vukobratović razmišlja...';
const TYPING_SPEED = 32;

const { appendCta, applyImageFallback, createStars, hideElement, prefersReducedMotion, setThinkingState, showElement, typeText } = window.KafaApp;

const vukobratovicImg = document.getElementById('vukobratovic-img');
const questionArea = document.getElementById('question-area');
const answerArea = document.getElementById('answer-area');
const questionsListDiv = document.getElementById('questions-list');
const backButton = document.getElementById('back-to-questions');
const customQuestionBtn = document.getElementById('custom-question-btn');
const starsContainer = document.querySelector('.stars-container');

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

function populateQuestions() {
    questionsListDiv.textContent = '';

    questionsAndAnswers.forEach((item, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = item.q;
        button.addEventListener('click', () => displayAnswer(index));
        questionsListDiv.appendChild(button);
    });

    questionsListDiv.style.display = 'grid';
    questionsListDiv.style.opacity = '1';
    questionsListDiv.classList.remove('hidden-via-js');
    showElement(customQuestionBtn, 'inline-flex');
}

function displayAnswer(index) {
    const selectedQA = questionsAndAnswers[index];
    const introDelay = prefersReducedMotion() ? 0 : 220;
    const revealDelay = prefersReducedMotion() ? 0 : 900;

    clearPendingWork();
    questionsListDiv.classList.add('hidden-via-js');
    hideElement(customQuestionBtn);
    setThinkingState(questionArea, THINKING_MESSAGE);
    questionArea.style.display = 'block';
    answerArea.style.display = 'none';
    showElement(questionArea);

    revealTimeout = window.setTimeout(() => {
        questionsListDiv.style.display = 'none';
        answerArea.style.display = 'block';
        backButton.classList.remove('visible');
        backButton.style.display = 'none';
        animatePortrait();

        revealTimeout = window.setTimeout(() => {
            questionArea.textContent = selectedQA.q;
            showElement(answerArea);

            cancelTyping = typeText(selectedQA.a, answerArea, {
                speed: TYPING_SPEED,
                onComplete: () => {
                    if (selectedQA.cta) {
                        appendCta(answerArea, selectedQA.cta);
                    }

                    showElement(backButton, 'inline-flex');
                }
            });
        }, revealDelay);
    }, introDelay);
}

function restoreQuestionList() {
    clearPendingWork();

    hideElement(questionArea);
    hideElement(answerArea);
    hideElement(backButton);

    window.setTimeout(() => {
        questionsListDiv.style.display = 'grid';
        questionsListDiv.style.opacity = '0';
        questionsListDiv.classList.remove('hidden-via-js');

        requestAnimationFrame(() => {
            questionsListDiv.style.opacity = '1';
            showElement(customQuestionBtn, 'inline-flex');
        });
    }, prefersReducedMotion() ? 0 : 350);
}

backButton.addEventListener('click', restoreQuestionList);

customQuestionBtn.addEventListener('click', () => {
    window.location.href = 'custom.html';
});

document.addEventListener('DOMContentLoaded', () => {
    applyImageFallback(vukobratovicImg);
    populateQuestions();
    createStars(starsContainer);
});

window.addEventListener('beforeunload', clearPendingWork);
