// Language code mapper for different APIs
const languageCodeMap = {
    // LibreTranslate and standard codes
    'pt-br': 'pt',  // Portuguese Brazil -> Portuguese
    'zh-TW': 'zh',  // Chinese Traditional -> Chinese
    'pt': 'pt',
    'zh': 'zh',
    'fil': 'tl',    // Filipino -> Tagalog
    'my': 'my',     // Burmese
    'km': 'km',     // Khmer
    'lo': 'lo',     // Lao
    'rw': 'rw',     // Kinyarwanda
};

// Get compatible language code for API
function getCompatibleLangCode(langCode) {
    return languageCodeMap[langCode] || langCode;
}

// Debug logging helper
const DEBUG_MODE = true;
function debugLog(message, data = null) {
    if (DEBUG_MODE) {
        if (data) {
            console.log(`[TRANSLATOR] ${message}`, data);
        } else {
            console.log(`[TRANSLATOR] ${message}`);
        }
    }
}

// Helper to fetch with timeout
async function fetchWithTimeout(resource, options = {}, timeout = 12000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
        return await fetch(resource, {
            ...options,
            signal: controller.signal
        });
    } finally {
        clearTimeout(id);
    }
}

async function requestTranslation(url, options, extractText) {
    try {
        const response = await fetchWithTimeout(url, options, 12000);
        if (!response.ok) {
            const errorText = await response.text();
            debugLog(`HTTP error from ${url}: ${response.status}`, errorText);
            return null;
        }
        const data = await response.json();
        return extractText(data);
    } catch (error) {
        debugLog(`Network request failed for ${url}:`, {message: error.message, name: error.name});
        return null;
    }
}

// On page load, show debug info
window.addEventListener('load', () => {
    debugLog('Translator loaded successfully');
    debugLog('Browser:', navigator.userAgent);
    debugLog('Online status:', navigator.onLine);
});

// Track character count
document.getElementById('inputLang').addEventListener('input', () => {
    const charCount = document.getElementById('inputLang').value.length;
    const charCountElement = document.getElementById('charCount');
    if (charCountElement) {
        charCountElement.textContent = Math.min(charCount, 5000);
    }
});

// Swap languages function
function swapLanguages() {
    const fromLang = document.getElementById('fromLang');
    const toLang = document.getElementById('toLang');
    [fromLang.value, toLang.value] = [toLang.value, fromLang.value];
    
    const input = document.getElementById('inputLang').value;
    const output = document.getElementById('outputLang').value;
    if (input && output) {
        document.getElementById('inputLang').value = output;
        document.getElementById('outputLang').value = input;
    }
}

// Translate text using multiple professional APIs with fallback
async function translateText() {
    const input = document.getElementById('inputLang').value.trim();
    const output = document.getElementById('outputLang');
    let fromLang = document.getElementById('fromLang').value;
    let toLang = document.getElementById('toLang').value;

    // Map language codes to API-compatible codes
    const mappedFromLang = getCompatibleLangCode(fromLang);
    const mappedToLang = getCompatibleLangCode(toLang);

    debugLog(`Translation requested: "${input.substring(0, 50)}..." from ${fromLang} to ${toLang}`);
    debugLog(`Mapped language codes: ${mappedFromLang} -> ${mappedToLang}`);

    if (!input) {
        output.value = "Please enter text to translate";
        return;
    }

    if (mappedFromLang === mappedToLang) {
        output.value = input;
        debugLog('Source and target languages are same, returning input as-is');
        return;
    }

    output.value = "Translating...";

    if (!navigator.onLine) {
        output.value = "❌ No internet connection. Please check your network.";
        return;
    }

    // API 1: LibreTranslate Official (DE) - Production-grade open-source
    debugLog('Attempting API 1: LibreTranslate (de)');
    const libreTranslateDE = await requestTranslation('https://libretranslate.de/translate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            q: input,
            source: mappedFromLang,
            target: mappedToLang
        })
    }, data => data.translatedText);

    if (libreTranslateDE) {
        debugLog('✓ Success with LibreTranslate (DE)');
        output.value = libreTranslateDE;
        return;
    }

    // API 2: LibreTranslate Official (COM) - Alternate instance
    debugLog('Attempting API 2: LibreTranslate (com)');
    const libreTranslateCOM = await requestTranslation('https://libretranslate.com/translate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            q: input,
            source: mappedFromLang,
            target: mappedToLang
        })
    }, data => data.translatedText);

    if (libreTranslateCOM) {
        debugLog('✓ Success with LibreTranslate (COM)');
        output.value = libreTranslateCOM;
        return;
    }

    // API 3: MyMemory Translation API - Reliable fallback
    debugLog('Attempting API 3: MyMemory Translation');
    const myMemoryText = await requestTranslation(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(input)}&langpair=${mappedFromLang}|${mappedToLang}`,
        {},
        data => {
            if (data.responseStatus === 200 && data.responseData && data.responseData.translatedText) {
                return data.responseData.translatedText;
            }
            return null;
        }
    );

    if (myMemoryText) {
        debugLog('✓ Success with MyMemory');
        output.value = myMemoryText;
        return;
    }

    // API 4: Argos Open Tech - Fallback alternative
    debugLog('Attempting API 4: Argos Open Tech');
    const argosText = await requestTranslation('https://translate.argosopentech.com/translate', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            q: input,
            source: mappedFromLang,
            target: mappedToLang
        })
    }, data => data.translatedText);

    if (argosText) {
        debugLog('✓ Success with Argos Open Tech');
        output.value = argosText;
        return;
    }

    // All APIs failed
    output.value = "❌ Translation failed. All services are currently unavailable. Please try again later.";
    debugLog('❌ All translation APIs failed');
}

// Copy translation to clipboard
function copyText() {
    const output = document.getElementById('outputLang');
    if (!output.value || output.value.includes('please') || output.value.includes('Error')) {
        alert('Nothing to copy!');
        return;
    }

    navigator.clipboard.writeText(output.value).then(() => {
        const button = event.target.closest('button');
        const originalText = button.innerHTML;
        button.innerHTML = '<i class="fas fa-check"></i> Copied!';
        setTimeout(() => {
            button.innerHTML = originalText;
        }, 2000);
    }).catch(() => {
        alert('Failed to copy text');
    });
}

// Speak translation text
function speakText() {
    const output = document.getElementById('outputLang').value;
    if (!output || output.includes('please') || output.includes('Error')) {
        alert('Nothing to speak!');
        return;
    }

    const toLang = document.getElementById('toLang').value;
    const languageMap = {
        'en': 'en-US',
        'de': 'de-DE',
        'fr': 'fr-FR',
        'es': 'es-ES',
        'it': 'it-IT',
        'pt': 'pt-PT',
        'pt-BR': 'pt-BR',
        'nl': 'nl-NL',
        'pl': 'pl-PL',
        'ru': 'ru-RU',
        'uk': 'uk-UA',
        'el': 'el-GR',
        'sv': 'sv-SE',
        'zh-CN': 'zh-CN',
        'zh-TW': 'zh-TW',
        'ja': 'ja-JP',
        'ko': 'ko-KR',
        'hi': 'hi-IN',
        'th': 'th-TH',
        'vi': 'vi-VN',
        'id': 'id-ID',
        'fil': 'fil-PH',
        'my': 'my-MM',
        'ar': 'ar-SA',
        'he': 'he-IL',
        'fa': 'fa-IR',
        'ur': 'ur-PK',
        'kin': 'rw-RW',
        'sw': 'sw-KE',
        'am': 'am-ET',
        'es-MX': 'es-MX',
        'fr-CA': 'fr-CA'
    };

    const utterance = new SpeechSynthesisUtterance(output);
    utterance.lang = languageMap[toLang] || 'en-US';
    utterance.rate = 1;
    utterance.pitch = 1;
    
    speechSynthesis.speak(utterance);
}

// Allow Enter key to translate (Ctrl+Enter or Shift+Enter)
document.getElementById('inputLang').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.shiftKey) && e.key === 'Enter') {
        translateText();
    }
});
