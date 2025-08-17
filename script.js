import * as pdfjsLib from "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.677/pdf.min.mjs";

// --- Configuration ---
// Set the worker source for PDF.js. This is crucial for it to work.
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.2.677/pdf.worker.min.mjs`;

const LLAMA_API_ENDPOINT = 'http://localhost:11434/api/generate';
const LLAMA_MODEL = 'llama3'; // Or whichever model you are using

// --- DOM Elements ---
const sourceLocalRadio = document.getElementById('source-local');
const sourceRemoteRadio = document.getElementById('source-remote');
const localFileInputContainer = document.getElementById('local-file-input-container');
const remoteUrlInputContainer = document.getElementById('remote-url-input-container');
const localPdfInput = document.getElementById('pdf-local-input');
const remotePdfInput = document.getElementById('pdf-remote-input');
const startPageInput = document.getElementById('start-page-input');
const endPageInput = document.getElementById('end-page-input');
const promptInput = document.getElementById('prompt-input');
const processButton = document.getElementById('process-button');
const statusArea = document.getElementById('status-area');
const jsonOutput = document.getElementById('json-output');
const downloadButton = document.getElementById('download-button');

// --- Global State ---
let aggregatedResults = [];

// --- UI Logic ---
sourceLocalRadio.addEventListener('change', () => {
    if (sourceLocalRadio.checked) {
        localFileInputContainer.style.display = 'block';
        remoteUrlInputContainer.style.display = 'none';
    }
});

sourceRemoteRadio.addEventListener('change', () => {
    if (sourceRemoteRadio.checked) {
        localFileInputContainer.style.display = 'none';
        remoteUrlInputContainer.style.display = 'block';
    }
});

// --- Event Listeners ---
processButton.addEventListener('click', handleProcessButtonClick);
downloadButton.addEventListener('click', handleDownloadButtonClick);

// --- Main Handler ---
async function handleProcessButtonClick() {
    // 1. Reset state and UI
    aggregatedResults = [];
    jsonOutput.textContent = '';
    downloadButton.disabled = true;
    processButton.disabled = true;
    updateStatus('Starting process...', 'processing');

    // 2. Get and validate inputs
    const source = sourceLocalRadio.checked ? 'local' : 'remote';
    const file = localPdfInput.files[0];
    const url = remotePdfInput.value.trim();
    const startPage = parseInt(startPageInput.value);
    const endPageVal = endPageInput.value;

    if (source === 'local' && !file) {
        updateStatus('Error: Please select a local PDF file.', 'error');
        processButton.disabled = false;
        return;
    }
    if (source === 'remote' && !url) {
        updateStatus('Error: Please enter a PDF URL.', 'error');
        processButton.disabled = false;
        return;
    }
    if (isNaN(startPage) || startPage < 1) {
        updateStatus('Error: Invalid start page number.', 'error');
        processButton.disabled = false;
        return;
    }

    try {
        // 3. Load PDF
        updateStatus('Loading PDF...', 'processing');
        const pdfDataSource = source === 'local' ? await readFileAsArrayBuffer(file) : { url };
        const pdf = await pdfjsLib.getDocument(pdfDataSource).promise;

        const endPage = endPageVal ? parseInt(endPageVal) : pdf.numPages;
        if (isNaN(endPage) || endPage < startPage || endPage > pdf.numPages) {
            updateStatus(`Error: Invalid end page. The PDF has ${pdf.numPages} pages.`, 'error');
            processButton.disabled = false;
            return;
        }
        endPageInput.value = endPage; // Update UI with actual end page if it was empty

        // 4. Process pages
        for (let i = startPage; i <= endPage; i++) {
            updateStatus(`Processing page ${i} of ${endPage}...`, 'processing');
            const pageText = await extractTextFromPage(pdf, i);

            if (!pageText.trim()) {
                console.warn(`Page ${i} has no text content. Skipping.`);
                continue;
            }

            const llamaResponse = await queryLlama(pageText, i);

            // The model might return a string that is a JSON array.
            // We need to parse it and add the elements to our aggregated results.
            try {
                const parsedResponse = JSON.parse(llamaResponse);
                if (Array.isArray(parsedResponse)) {
                    // Add page number to each element if not already present
                    const itemsWithPage = parsedResponse.map(item => ({ ...item, pagina: item.pagina || i }));
                    aggregatedResults.push(...itemsWithPage);
                }
            } catch (e) {
                console.error(`Could not parse JSON from Llama response for page ${i}:`, e);
                console.error("Problematic response:", llamaResponse);
                // Even if one page fails to parse, we can continue with others
            }

            // Update the UI with partial results
            jsonOutput.textContent = JSON.stringify(aggregatedResults, null, 2);
        }

        // 5. Finalize
        updateStatus(`Process complete. ${aggregatedResults.length} elements found.`, 'success');
        downloadButton.disabled = false;

    } catch (error) {
        console.error('An error occurred:', error);
        updateStatus(`Error: ${error.message}`, 'error');
    } finally {
        processButton.disabled = false;
    }
}

// --- Helper Functions ---

/**
 * Reads a local file as an ArrayBuffer.
 * @param {File} file - The file from the input.
 * @returns {Promise<Uint8Array>}
 */
function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(new Uint8Array(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(file);
    });
}

/**
 * Extracts text content from a specific page of a PDF document.
 * @param {pdfjsLib.PDFDocumentProxy} pdf - The loaded PDF document.
 * @param {number} pageNum - The 1-based page number.
 * @returns {Promise<string>}
 */
async function extractTextFromPage(pdf, pageNum) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    return textContent.items.map(item => item.str).join(' ');
}

/**
 * Sends the page text and prompt to the Llama API.
 * @param {string} pageText - The text extracted from a PDF page.
 * @param {number} pageNum - The current page number.
 * @returns {Promise<string>} The content of the Llama response.
 */
async function queryLlama(pageText, pageNum) {
    const fullPrompt = `${promptInput.value}\n\n--- Texto da Página ${pageNum} ---\n\n${pageText}`;

    try {
        const response = await fetch(LLAMA_API_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: LLAMA_MODEL,
                prompt: fullPrompt,
                stream: false, // We want the full response at once
            }),
        });

        if (!response.ok) {
            throw new Error(`Llama API request failed with status ${response.status}`);
        }

        const data = await response.json();
        // The actual text response is in the 'response' property for Ollama
        return data.response;
    } catch (error) {
        // Handle potential CORS errors or network failures
        console.error('Llama API call failed:', error);
        throw new Error('Failed to connect to Llama API. Ensure the local server is running and accessible.');
    }
}

/**
 * Updates the status area with a message and a class for styling.
 * @param {string} message - The message to display.
 * @param {'processing' | 'success' | 'error' | 'info'} type - The type of message.
 */
function updateStatus(message, type = 'info') {
    statusArea.querySelector('p').textContent = message;
    statusArea.className = type; // e.g., 'processing', 'success', 'error'
}

/**
 * Handles the download button click.
 */
function handleDownloadButtonClick() {
    if (aggregatedResults.length === 0) {
        alert('No results to download.');
        return;
    }

    const jsonData = JSON.stringify(aggregatedResults, null, 2);
    const blob = new Blob([jsonData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'extracted_elements.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
