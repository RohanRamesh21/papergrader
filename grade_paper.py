import os
import base64
import json
import requests
import argparse
from typing import Dict, Any, List

# --- Constants ---
API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent"

# New prompt specifically for generating the answer key from a clean paper
ANSWER_KEY_PROMPT = """You are an expert AI assistant specialized in analyzing educational documents and exams.
Your task is to analyze the provided image of a multiple-choice question paper and determine the correct answer for each question.

Your instructions are:
1. Read each question carefully.
2. Determine the correct option (e.g., A, B, C, D) for every question on the paper.
3. Return ONLY a single string containing the complete answer key.
4. The format must be a comma-separated list of question numbers followed by their correct answers.

Example of the required output format:
'1. A, 2. C, 3. B, 4. D, 5. A'

Do not include any other text, explanations, code blocks (like ```json), or introductory phrases. Your entire response must be just the answer key string.
"""

# Existing prompt for evaluating a student's marked paper
EVALUATION_PROMPT = """You are an expert AI exam evaluator. Your task is to analyze an image of a multiple-choice question paper where a student has marked their answers.

You will be given:
1. An image of the question paper with ticked answers.
2. A correct answer key.

Your instructions are:
1.  Carefully examine the image to identify each question number and the option (e.g., A, B, C, D) that the student has ticked or marked as their answer.
2.  Compare the student's marked answer for each question with the correct answer provided in the answer key.
3.  If a question is not attempted or the mark is ambiguous, mark it as "Unanswered".
4.  You MUST return the result in a structured JSON format. The JSON object should have a single key "evaluation" which is an array of objects.
5.  Each object in the array should contain "questionNumber", "studentAnswer", and "correctAnswer".

Example of expected JSON output:
{
  "evaluation": [
    { "questionNumber": 1, "studentAnswer": "A", "correctAnswer": "A" },
    { "questionNumber": 2, "studentAnswer": "C", "correctAnswer": "B" }
  ]
}

Do not include any explanations or introductory text outside of the JSON object.
"""

# --- Helper Functions ---

def image_to_base64(image_path: str) -> str:
    """Converts an image file to a base64 encoded string."""
    try:
        with open(image_path, "rb") as image_file:
            return base64.b64encode(image_file.read()).decode('utf-8')
    except FileNotFoundError:
        raise FileNotFoundError(f"The file '{image_path}' was not found.")
    except Exception as e:
        raise Exception(f"Error reading or encoding the image: {e}")

def generate_answer_key_from_image(api_key: str, image_base64: str) -> str:
    """Calls Gemini to generate an answer key from a clean paper image."""
    payload = {
        "contents": [{
            "parts": [
                {"text": "Generate the answer key for this question paper."},
                {"inlineData": {"mimeType": "image/jpeg", "data": image_base64}}
            ]
        }],
        "systemInstruction": {"parts": [{"text": ANSWER_KEY_PROMPT}]}
    }
    headers = {'Content-Type': 'application/json'}
    params = {'key': api_key}
    
    print("Sending request to Gemini API to generate answer key...")
    try:
        response = requests.post(API_URL, headers=headers, params=params, json=payload, timeout=120)
        response.raise_for_status()
        api_response = response.json()
        # Extract the text which should be the answer key string
        key = api_response["candidates"][0]["content"]["parts"][0]["text"]
        return key.strip()
    except (requests.exceptions.RequestException, KeyError, IndexError) as e:
        print(f"API request for answer key generation failed: {e}")
        if 'response' in locals():
            print("Full response:", response.text)
        raise Exception(f"Failed to generate answer key: {e}")
def evaluate_student_paper(api_key: str, image_base64: str, answer_key: str) -> Dict[str, Any]:
    """Calls Gemini to evaluate the student's marked paper."""
    user_prompt = f"Please evaluate the provided question paper image using the following answer key:\n\n{answer_key}"
    payload = {
        "contents": [{
            "parts": [
                {"text": user_prompt},
                {"inlineData": {"mimeType": "image/jpeg", "data": image_base64}}
            ]
        }],
        "systemInstruction": {"parts": [{"text": EVALUATION_PROMPT}]},
        "generationConfig": {"responseMimeType": "application/json"}
    }
    headers = {'Content-Type': 'application/json'}
    params = {'key': api_key}
    
    print("Sending request to Gemini API to evaluate student paper...")
    try:
        response = requests.post(API_URL, headers=headers, params=params, json=payload, timeout=120)
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        print(f"API request for evaluation failed: {e}")
        if 'response' in locals():
            print("Full response:", response.text)
        raise Exception(f"Failed to evaluate student paper: {e}")

def parse_answer_key(answer_key_string: str) -> Dict[str, str]:
    """Parse the answer key string into a structured dictionary."""
    try:
        answer_dict = {}
        # Handle format like "1. A, 2. C, 3. B, 4. D"
        items = answer_key_string.split(',')
        for item in items:
            item = item.strip()
            if '.' in item:
                parts = item.split('.', 1)
                if len(parts) == 2:
                    q_num = parts[0].strip()
                    answer = parts[1].strip().upper()
                    answer_dict[q_num] = answer
        return answer_dict
    except Exception as e:
        print(f"Error parsing answer key: {e}")
        return {}

def validate_answer_key(answer_key_dict: Dict[str, str]) -> bool:
    """Validate that the answer key is properly formatted."""
    if not answer_key_dict:
        return False
    
    # Check if answers are valid options
    valid_options = {'A', 'B', 'C', 'D', 'E'}
    for q_num, answer in answer_key_dict.items():
        if not q_num.isdigit() or int(q_num) <= 0:
            return False
        if answer not in valid_options:
            return False
    return True

def validate_image_file(image_path: str) -> bool:
    """Validate that the image file exists and has a valid format."""
    if not os.path.exists(image_path):
        return False
    
    valid_extensions = {'.jpg', '.jpeg', '.png', '.gif', '.bmp'}
    _, ext = os.path.splitext(image_path.lower())
    return ext in valid_extensions

def calculate_score(evaluation_data: List[Dict[str, Any]], correct_marks: float, wrong_marks: float, total_marks: float) -> Dict[str, Any]:
    """Calculates the score with bounds checking and generates a detailed report."""
    score = 0
    correct_count = 0
    wrong_count = 0
    unanswered_count = 0
    detailed_results = []
    
    for item in evaluation_data:
        student_ans = item.get("studentAnswer", "Unanswered").strip()
        correct_ans = item.get("correctAnswer", "").strip()
        result_status = ''
        
        if student_ans.lower() == "unanswered" or not student_ans:
            unanswered_count += 1
            result_status = 'Unanswered'
        elif student_ans.lower() == correct_ans.lower():
            correct_count += 1
            score += correct_marks
            result_status = 'Correct'
        else:
            wrong_count += 1
            score -= wrong_marks
            result_status = 'Wrong'
        
        item['resultStatus'] = result_status
        detailed_results.append(item)
    
    # Ensure score doesn't go below 0 or above total marks
    score = max(0, min(score, total_marks))
    
    return {
        "score": score,
        "correctCount": correct_count,
        "wrongCount": wrong_count,
        "unansweredCount": unanswered_count,
        "totalQuestions": len(evaluation_data),
        "detailedResults": detailed_results
    }

def print_results(results: Dict[str, Any], total_marks: float):
    """Prints the final evaluation results in a formatted way."""
    # This function remains the same as before
    print("\n" + "="*50)
    print(" " * 15 + "EVALUATION RESULTS")
    print("="*50)
    print(f"\nFinal Score: {results['score']:.2f} / {total_marks}")
    print("\n--- Summary ---")
    print(f"Correct Answers:      {results['correctCount']}")
    print(f"Wrong Answers:        {results['wrongCount']}")
    print(f"Unanswered Questions: {results['unansweredCount']}")
    print(f"Total Questions:      {results['totalQuestions']}")
    print("\n--- Detailed Breakdown ---")
    print("-" * 50)
    print(f"{'Q#':<5} | {'Student Answer':<15} | {'Correct Answer':<15} | {'Result':<10}")
    print("-" * 50)
    for item in results['detailedResults']:
        q_num = item.get('questionNumber', 'N/A')
        s_ans = item.get('studentAnswer', 'N/A')
        c_ans = item.get('correctAnswer', 'N/A')
        status = item.get('resultStatus', 'N/A')
        print(f"{str(q_num):<5} | {s_ans:<15} | {c_ans:<15} | {status:<10}")
    print("-" * 50)

# --- Main Execution ---

def main():
    """Main function to run the script."""
    parser = argparse.ArgumentParser(description="Evaluate a question paper image using a two-step Gemini API workflow.")
    parser.add_argument("clean_paper_path", help="The file path to the CLEAN, UNMARKED question paper image (for key generation).")
    parser.add_argument("student_paper_path", help="The file path to the STUDENT'S MARKED question paper image (for evaluation).")
    parser.add_argument("--key", help="Your Google AI Studio API Key.", required=True)
    parser.add_argument("--total_marks", type=float, default=100.0, help="Total marks for the paper.")
    parser.add_argument("--correct", type=float, default=4.0, help="Marks for a correct answer.")
    parser.add_argument("--wrong", type=float, default=1.0, help="Marks to deduct for a wrong answer (negative marking).")
    
    args = parser.parse_args()

    # Validate input files
    if not validate_image_file(args.clean_paper_path):
        print(f"Error: Invalid or missing clean paper image: {args.clean_paper_path}")
        return
    
    if not validate_image_file(args.student_paper_path):
        print(f"Error: Invalid or missing student paper image: {args.student_paper_path}")
        return

    # Validate scoring parameters
    if args.correct <= 0:
        print("Error: Marks for correct answers must be positive.")
        return
    
    if args.wrong < 0:
        print("Error: Wrong answer penalty cannot be negative.")
        return

    if args.total_marks <= 0:
        print("Error: Total marks must be positive.")
        return

    try:
        # --- Step 1: Generate Answer Key from the clean paper ---
        clean_image_b64 = image_to_base64(args.clean_paper_path)
        generated_answer_key = generate_answer_key_from_image(args.key, clean_image_b64)
        
        # Parse and validate the answer key
        answer_key_dict = parse_answer_key(generated_answer_key)
        if not validate_answer_key(answer_key_dict):
            print(f"Error: Generated answer key is invalid: '{generated_answer_key}'")
            print("Please check the clean paper image and try again.")
            return
        
        print(f"\n✅ Step 1 Complete. Generated Answer Key: '{generated_answer_key}'")
        print(f"Parsed {len(answer_key_dict)} questions\n")

        # --- Step 2: Evaluate Student's Paper using the generated key ---
        student_image_b64 = image_to_base64(args.student_paper_path)
        eval_response = evaluate_student_paper(args.key, student_image_b64, generated_answer_key)
        
        # --- Step 3: Parse, Calculate, and Print Final Results ---
        candidate = eval_response.get("candidates", [{}])[0]
        content_part = candidate.get("content", {}).get("parts", [{}])[0]
        evaluation_json = json.loads(content_part.get("text", "{}"))
        evaluation_list = evaluation_json.get("evaluation")
        
        if not evaluation_list:
            print("Error: The evaluation API response did not contain the expected 'evaluation' data.")
            print("Full response:", eval_response)
            return
            
        print("\n✅ Step 2 Complete. Student paper evaluated.")
        final_results = calculate_score(evaluation_list, args.correct, args.wrong, args.total_marks)
        print_results(final_results, args.total_marks)

    except (json.JSONDecodeError, KeyError, IndexError) as e:
        print(f"Error parsing the evaluation API response: {e}")
        print("Full response received from API:", eval_response if 'eval_response' in locals() else "No response available")
        return
    except Exception as e:
        print(f"An error occurred during processing: {e}")
        print("Please check your inputs and try again.")
        return


if __name__ == "__main__":
    main()
