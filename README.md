# AI Exam Grader

A modern web-based interface for automated exam grading using Google's Gemini AI.

## Features

- 🤖 **AI-Powered Grading**: Uses Google Gemini AI to analyze question papers and student answers
- 📊 **Complete Workflow**: Generate answer keys from clean papers and evaluate student submissions
- 🎯 **Accurate Scoring**: Customizable marking schemes with negative marking support
- 📱 **Modern UI**: Responsive design with drag-and-drop file uploads
- 📈 **Detailed Reports**: Comprehensive results with question-by-question breakdown
- 💾 **Export Results**: Download grading results as JSON files
- ⚙️ **Settings Persistence**: Automatically saves your configuration

## Quick Start

### Option 1: Direct Frontend (Recommended for simplicity)
1. Open `index.html` in your web browser
2. Enter your Google AI Studio API key
3. Upload your clean question paper and student's answer sheet
4. Configure scoring parameters
5. Click "Start Grading"

### Option 2: With Flask Backend (For advanced features)
1. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

2. Run the Flask server:
   ```bash
   python app.py
   ```

3. Open http://localhost:5000 in your browser

## Getting Your API Key

1. Go to [Google AI Studio](https://aistudio.google.com/)
2. Sign in with your Google account
3. Create a new API key
4. Copy the key and paste it in the application

## How It Works

### Step 1: Answer Key Generation
- Upload a clean, unmarked question paper
- The AI analyzes the questions and generates the correct answer key
- Example output: "1. A, 2. C, 3. B, 4. D, 5. A"

### Step 2: Student Paper Evaluation
- Upload the student's marked answer sheet
- The AI compares student answers with the generated answer key
- Identifies correct, wrong, and unanswered questions

### Step 3: Score Calculation
- Applies your scoring scheme (correct marks, negative marking)
- Generates detailed results with question-by-question breakdown
- Provides final score and summary statistics

## Supported File Formats

- **Images**: JPEG, PNG, GIF, BMP
- **Max Size**: 10MB per file
- **Quality**: Higher resolution images provide better accuracy

## Configuration Options

- **Total Marks**: Maximum possible score for the exam
- **Marks per Correct**: Points awarded for each correct answer
- **Negative Marking**: Points deducted for each wrong answer
- **API Key**: Your Google AI Studio API key (saved locally)

## Features

### Smart File Handling
- Drag and drop file uploads
- Image preview before processing
- File validation and size limits
- Easy file removal and replacement

### Progress Tracking
- Real-time progress indicators during processing
- Clear step-by-step workflow visualization
- Estimated processing time display

### Results Management
- Comprehensive score summary
- Detailed question-by-question breakdown
- Color-coded result indicators
- Export results as JSON
- Print-friendly result display

### Error Handling
- Detailed error messages
- Input validation
- Network error recovery
- File format validation

## Tips for Best Results

1. **Clean Paper Quality**:
   - Use high-resolution scans
   - Ensure good lighting and contrast
   - Keep the paper flat and aligned

2. **Student Paper Quality**:
   - Clear, dark marks for answers
   - Avoid smudging or unclear markings
   - Ensure all question numbers are visible

3. **Question Format**:
   - Works best with standard multiple-choice formats
   - Clear option labels (A, B, C, D)
   - Consistent question numbering

## Troubleshooting

### Common Issues

**"API Error" messages**:
- Check your API key is correct and active
- Ensure you have sufficient API quota
- Verify internet connection

**"Invalid answer key" errors**:
- Ensure the clean paper image is clear and readable
- Check that questions follow standard format
- Try a higher resolution image

**"File too large" errors**:
- Compress images before uploading
- Maximum file size is 10MB
- Use JPEG format for smaller file sizes

### Browser Compatibility
- Works best in modern browsers (Chrome, Firefox, Safari, Edge)
- Requires JavaScript to be enabled
- Some features may not work in Internet Explorer

## Privacy & Security

- All processing happens via Google's Gemini API
- Files are not stored on any server
- API keys are stored locally in your browser
- No personal data is transmitted except to Google AI

## License

This project is open source and available under the MIT License.

## Support

For issues and questions:
1. Check this README for common solutions
2. Verify your API key and internet connection
3. Ensure file formats and sizes are supported
4. Try with different image quality settings

## Version History

- **v1.0.0**: Initial release with core grading functionality
- Modern web interface with drag-and-drop uploads
- Real-time progress tracking and detailed results
- Export functionality and settings persistence
