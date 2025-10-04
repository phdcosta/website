import os
import fitz  # PyMuPDF
from flask import Flask, request, jsonify
from flask_cors import CORS

# Create the Flask application
app = Flask(__name__)

# Apply CORS to the app to allow requests from the frontend
CORS(app)

# Define the directory to store uploaded files
UPLOAD_FOLDER = 'uploads'
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

# Configure the upload folder
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

@app.route('/api/upload', methods=['POST'])
def upload_file():
    """
    API endpoint to upload a PDF file and extract its text.
    """
    # Check if a file was sent in the request
    if 'file' not in request.files:
        return jsonify({"error": "No file part in the request"}), 400

    file = request.files['file']

    # Check if the filename is empty
    if file.filename == '':
        return jsonify({"error": "No file selected for uploading"}), 400

    # Check if the file is a PDF
    if file and file.filename.endswith('.pdf'):
        # Save the file to the upload folder
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], file.filename)
        file.save(filepath)

        try:
            # Open the PDF with PyMuPDF
            doc = fitz.open(filepath)
            text = ""
            # Iterate through each page and extract text
            for page in doc:
                text += page.get_text()

            # Close the document
            doc.close()

            # Return the extracted text as a JSON response
            return jsonify({"extracted_text": text})

        except Exception as e:
            # Handle potential errors during PDF processing
            return jsonify({"error": f"Error processing PDF file: {str(e)}"}), 500
        finally:
            # Clean up the saved file after processing
            if os.path.exists(filepath):
                os.remove(filepath)
    else:
        # Return an error if the file is not a PDF
        return jsonify({"error": "Invalid file type, please upload a PDF"}), 400

if __name__ == '__main__':
    # Run the Flask app
    app.run(debug=True, port=5000)