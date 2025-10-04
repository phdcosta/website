document.addEventListener('DOMContentLoaded', () => {
    const uploadForm = document.getElementById('upload-form');
    const pdfFileInput = document.getElementById('pdf-file-input');
    const loadingIndicator = document.getElementById('loading-indicator');
    const textContainer = document.getElementById('extracted-text-container');

    // Define the backend API URL
    const apiUrl = 'http://127.0.0.1:5000/api/upload';

    uploadForm.addEventListener('submit', async (event) => {
        event.preventDefault(); // Prevent the default form submission

        const file = pdfFileInput.files[0];
        if (!file) {
            alert('Please select a PDF file to upload.');
            return;
        }

        // Show loading indicator and clear previous results
        loadingIndicator.style.display = 'block';
        textContainer.textContent = '';

        // Create a FormData object to send the file
        const formData = new FormData();
        formData.append('file', file);

        try {
            // Make the API request
            const response = await fetch(apiUrl, {
                method: 'POST',
                body: formData,
            });

            const result = await response.json();

            if (response.ok) {
                // Display the extracted text on success
                textContainer.textContent = result.extracted_text;
            } else {
                // Display an error message if the API returns one
                textContainer.textContent = `Error: ${result.error || 'An unknown error occurred.'}`;
            }
        } catch (error) {
            // Handle network or other fetch-related errors
            console.error('Fetch error:', error);
            textContainer.textContent = 'An error occurred while communicating with the server. Please ensure the backend is running and accessible.';
        } finally {
            // Hide the loading indicator
            loadingIndicator.style.display = 'none';
        }
    });
});