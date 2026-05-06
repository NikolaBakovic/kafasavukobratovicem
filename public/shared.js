(() => {
    const SITE_CTA = Object.freeze({
        href: 'https://vukobratovicevidani.rs',
        label: 'Vukobratovićeve dane robotike',
        prefix: 'Da saznate još o najvećem regionalnom takmičenju u robotici, posetite '
    });

    const PLACEHOLDER_IMAGE = 'placeholder.svg';
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    function prefersReducedMotion() {
        return reducedMotionQuery.matches;
    }

    function showElement(element, displayType = 'block') {
        if (!element) {
            return;
        }

        element.style.display = displayType;
        requestAnimationFrame(() => {
            element.classList.add('visible');
        });
    }

    function hideElement(element) {
        if (!element) {
            return;
        }

        element.classList.remove('visible');
        const transitionDuration = parseFloat(getComputedStyle(element).transitionDuration.split(',')[0]) * 1000 || 300;
        window.setTimeout(() => {
            element.style.display = 'none';
        }, transitionDuration);
    }

    function createStars(container, count = 120) {
        if (!container) {
            return;
        }

        container.textContent = '';

        if (prefersReducedMotion()) {
            return;
        }

        const fragment = document.createDocumentFragment();

        for (let index = 0; index < count; index += 1) {
            const star = document.createElement('div');
            const size = Math.random() * 2.4 + 0.8;
            const startX = Math.random() * 100;
            const endXOffset = (Math.random() - 0.5) * 18;
            const endX = Math.min(Math.max(startX + endXOffset, 0), 100);

            star.className = 'star';
            star.style.width = `${size}px`;
            star.style.height = `${size}px`;
            star.style.top = `${Math.random() * 100}vh`;
            star.style.left = `${Math.random() * 100}vw`;
            star.style.setProperty('--start-x', `${startX}vw`);
            star.style.setProperty('--end-x', `${endX}vw`);
            star.style.animationDuration = `${Math.random() * 12 + 9}s`;
            star.style.animationDelay = `${Math.random() * 4}s`;

            fragment.appendChild(star);
        }

        container.appendChild(fragment);
    }

    function applyImageFallback(imageElement) {
        if (!imageElement) {
            return;
        }

        function handleError() {
            imageElement.removeEventListener('error', handleError);
            imageElement.src = PLACEHOLDER_IMAGE;
            imageElement.alt = 'Ilustracija profesora Miomira Vukobratovića';
        }

        imageElement.addEventListener('error', handleError);
    }

    function setThinkingState(container, message) {
        if (!container) {
            return;
        }

        container.textContent = '';
        const thinkingMessage = document.createElement('span');
        thinkingMessage.className = 'thinking-animation';
        thinkingMessage.textContent = message;
        container.appendChild(thinkingMessage);
    }

    function typeText(text, element, options = {}) {
        const normalizedText = typeof text === 'string' ? text : '';
        const speed = options.speed ?? 30;
        let timeoutId = 0;
        let characterIndex = 0;

        element.textContent = '';
        element.classList.add('typing-cursor');

        if (prefersReducedMotion()) {
            element.textContent = normalizedText;
            element.classList.remove('typing-cursor');
            options.onComplete?.();
            return () => {};
        }

        function typeNextCharacter() {
            characterIndex += 1;
            element.textContent = normalizedText.slice(0, characterIndex);

            if (characterIndex < normalizedText.length) {
                timeoutId = window.setTimeout(typeNextCharacter, speed);
                return;
            }

            element.classList.remove('typing-cursor');
            options.onComplete?.();
        }

        if (!normalizedText) {
            element.classList.remove('typing-cursor');
            options.onComplete?.();
            return () => {};
        }

        timeoutId = window.setTimeout(typeNextCharacter, speed);

        return () => {
            if (timeoutId) {
                window.clearTimeout(timeoutId);
            }

            element.classList.remove('typing-cursor');
        };
    }

    function appendCta(container, cta = SITE_CTA) {
        if (!container || !cta?.href || !cta?.label) {
            return;
        }

        const ctaParagraph = document.createElement('p');
        const link = document.createElement('a');

        ctaParagraph.className = 'answer-cta';
        ctaParagraph.append(document.createTextNode(cta.prefix ?? 'Saznajte više na '));

        link.href = cta.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = cta.label;

        ctaParagraph.appendChild(link);
        container.appendChild(ctaParagraph);
    }

    window.KafaApp = {
        SITE_CTA,
        appendCta,
        applyImageFallback,
        createStars,
        hideElement,
        prefersReducedMotion,
        setThinkingState,
        showElement,
        typeText
    };
})();
