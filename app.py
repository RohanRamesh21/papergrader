from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import os
import base64
import json
from werkzeug.utils import secure_filename
import tempfile
from grade_paper import (
    image_to_base64, 
    generate_answer_key_from_image, 
    evaluate_student_paper, 
    calculate_score,
    parse_answer_key,
    validate_answer_key,
    validate_image_file
)

app = Flask(__name__)
CORS(app)

# Configuration
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size
UPLOAD_FOLDER = tempfile.mkdtemp()
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# Serve static files
@app.route('/')
def serve_index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:filename>')
def serve_static(filename):
    return send_from_directory('.', filename)

@app.route('/api/generate-answer-key', methods=['POST'])
def api_generate_answer_key():
    try:
        # Get data from request
        data = request.get_json()
        
        if not data or 'api_key' not in data or 'image_data' not in data:
            return jsonify({'error': 'Missing required fields: api_key, image_data'}), 400
        
        api_key = data['api_key']
        image_data = data['image_data']
        
        # Remove data URL prefix if present
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        
        # Generate answer key
        answer_key = generate_answer_key_from_image(api_key, image_data)
        
        # Parse and validate answer key
        answer_key_dict = parse_answer_key(answer_key)
        if not validate_answer_key(answer_key_dict):
            return jsonify({
                'error': f'Generated answer key is invalid: {answer_key}',
                'answer_key': answer_key
            }), 400
        
        return jsonify({
            'success': True,
            'answer_key': answer_key,
            'parsed_questions': len(answer_key_dict)
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/evaluate-paper', methods=['POST'])
def api_evaluate_paper():
    try:
        # Get data from request
        data = request.get_json()
        
        required_fields = ['api_key', 'image_data', 'answer_key']
        if not data or not all(field in data for field in required_fields):
            return jsonify({'error': f'Missing required fields: {required_fields}'}), 400
        
        api_key = data['api_key']
        image_data = data['image_data']
        answer_key = data['answer_key']
        
        # Remove data URL prefix if present
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        
        # Evaluate student paper
        eval_response = evaluate_student_paper(api_key, image_data, answer_key)
        
        # Parse response
        candidate = eval_response.get("candidates", [{}])[0]
        content_part = candidate.get("content", {}).get("parts", [{}])[0]
        evaluation_json = json.loads(content_part.get("text", "{}"))
        evaluation_list = evaluation_json.get("evaluation")
        
        if not evaluation_list:
            return jsonify({
                'error': 'The evaluation API response did not contain expected evaluation data',
                'raw_response': eval_response
            }), 500
        
        return jsonify({
            'success': True,
            'evaluation': evaluation_list
        })
        
    except json.JSONDecodeError as e:
        return jsonify({'error': f'Failed to parse evaluation response: {str(e)}'}), 500
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/calculate-score', methods=['POST'])
def api_calculate_score():
    try:
        # Get data from request
        data = request.get_json()
        
        required_fields = ['evaluation_data', 'correct_marks', 'wrong_marks', 'total_marks']
        if not data or not all(field in data for field in required_fields):
            return jsonify({'error': f'Missing required fields: {required_fields}'}), 400
        
        evaluation_data = data['evaluation_data']
        correct_marks = float(data['correct_marks'])
        wrong_marks = float(data['wrong_marks'])
        total_marks = float(data['total_marks'])
        
        # Validate inputs
        if correct_marks <= 0:
            return jsonify({'error': 'Marks for correct answers must be positive'}), 400
        if wrong_marks < 0:
            return jsonify({'error': 'Wrong answer penalty cannot be negative'}), 400
        if total_marks <= 0:
            return jsonify({'error': 'Total marks must be positive'}), 400
        
        # Calculate score
        results = calculate_score(evaluation_data, correct_marks, wrong_marks, total_marks)
        
        return jsonify({
            'success': True,
            'results': results
        })
        
    except ValueError as e:
        return jsonify({'error': f'Invalid numeric value: {str(e)}'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/grade-papers', methods=['POST'])
def api_grade_papers():
    """Complete grading workflow endpoint"""
    try:
        # Get data from request
        data = request.get_json()
        
        required_fields = ['api_key', 'clean_paper_data', 'student_paper_data', 
                          'correct_marks', 'wrong_marks', 'total_marks']
        if not data or not all(field in data for field in required_fields):
            return jsonify({'error': f'Missing required fields: {required_fields}'}), 400
        
        api_key = data['api_key']
        clean_paper_data = data['clean_paper_data']
        student_paper_data = data['student_paper_data']
        correct_marks = float(data['correct_marks'])
        wrong_marks = float(data['wrong_marks'])
        total_marks = float(data['total_marks'])
        
        # Remove data URL prefix if present
        if ',' in clean_paper_data:
            clean_paper_data = clean_paper_data.split(',')[1]
        if ',' in student_paper_data:
            student_paper_data = student_paper_data.split(',')[1]
        
        # Step 1: Generate answer key
        answer_key = generate_answer_key_from_image(api_key, clean_paper_data)
        
        # Parse and validate answer key
        answer_key_dict = parse_answer_key(answer_key)
        if not validate_answer_key(answer_key_dict):
            return jsonify({
                'error': f'Generated answer key is invalid: {answer_key}',
                'step': 'answer_key_generation'
            }), 400
        
        # Step 2: Evaluate student paper
        eval_response = evaluate_student_paper(api_key, student_paper_data, answer_key)
        
        # Parse evaluation response
        candidate = eval_response.get("candidates", [{}])[0]
        content_part = candidate.get("content", {}).get("parts", [{}])[0]
        evaluation_json = json.loads(content_part.get("text", "{}"))
        evaluation_list = evaluation_json.get("evaluation")
        
        if not evaluation_list:
            return jsonify({
                'error': 'The evaluation API response did not contain expected evaluation data',
                'step': 'paper_evaluation',
                'raw_response': eval_response
            }), 500
        
        # Step 3: Calculate final results
        results = calculate_score(evaluation_list, correct_marks, wrong_marks, total_marks)
        
        return jsonify({
            'success': True,
            'answer_key': answer_key,
            'evaluation': evaluation_list,
            'results': results,
            'summary': {
                'total_questions': len(answer_key_dict),
                'final_score': results['score'],
                'correct_count': results['correctCount'],
                'wrong_count': results['wrongCount'],
                'unanswered_count': results['unansweredCount']
            }
        })
        
    except json.JSONDecodeError as e:
        return jsonify({
            'error': f'Failed to parse evaluation response: {str(e)}',
            'step': 'response_parsing'
        }), 500
    except ValueError as e:
        return jsonify({
            'error': f'Invalid numeric value: {str(e)}',
            'step': 'input_validation'
        }), 400
    except Exception as e:
        return jsonify({
            'error': str(e),
            'step': 'unknown'
        }), 500

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'service': 'AI Exam Grader API',
        'version': '1.0.0'
    })

@app.errorhandler(413)
def too_large(e):
    return jsonify({'error': 'File too large. Maximum size is 16MB.'}), 413

@app.errorhandler(400)
def bad_request(e):
    return jsonify({'error': 'Bad request'}), 400

@app.errorhandler(500)
def internal_error(e):
    return jsonify({'error': 'Internal server error'}), 500

if __name__ == '__main__':
    # Create upload folder if it doesn't exist
    os.makedirs(UPLOAD_FOLDER, exist_ok=True)
    
    print("🚀 Starting AI Exam Grader Server...")
    print("📝 Frontend available at: http://localhost:5000")
    print("🔧 API endpoints available at: http://localhost:5000/api/")
    print("💡 Make sure you have your Google AI Studio API key ready!")
    
    app.run(debug=True, host='0.0.0.0', port=5000)
