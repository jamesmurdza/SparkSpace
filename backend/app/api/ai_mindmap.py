import io
from fastapi import APIRouter, File, Form, UploadFile, HTTPException
import os
import uuid
from pathlib import Path
from fastapi.responses import FileResponse
import google.generativeai as genai # type: ignore
import requests
from bs4 import BeautifulSoup
import graphviz # type: ignore
from dotenv import load_dotenv
from PyPDF2 import PdfReader

load_dotenv()
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))


Path("temp_images").mkdir(exist_ok=True)



router=APIRouter()


def get_text_from_link(url: str) -> str:
    """Fetches and extracts clean text from the link"""
    try:
        response=requests.get(url,timeout=10)
        response.raise_for_status()  # Raise an exception for bad status codes
        soup = BeautifulSoup(response.content, "html.parser")
        # Remove script and style elements
        for script_or_style in soup(["script", "style"]):
            script_or_style.decompose()
        # Get text and clean it up
        text = soup.get_text()
        lines = (line.strip() for line in text.splitlines())
        chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
        return "\n".join(chunk for chunk in chunks if chunk)
    except requests.RequestException as e:
        raise HTTPException(status_code=400, detail=f"Could not fetch or read link: {e}")
 

# async def get_text_from_file(file: UploadFile) -> str:
#     """Reads and returns text content from an uploaded file."""
#     try:
#         contents = await file.read()
#         return contents.decode("utf-8")
#     except Exception as e:
#         raise HTTPException(status_code=400, detail=f"Could not read file: {e}")
async def get_text_from_file(file: UploadFile) -> str:
    """
    Reads and returns text content from an uploaded file.
    Correctly handles both PDF and plain text files.
    """
    try:
        contents = await file.read()
        
        # Check the file's content type to decide how to process it
        if file.content_type == "application/pdf":
            # Use pypdf to extract text from the PDF bytes
            pdf_stream = io.BytesIO(contents)
            reader = PdfReader(pdf_stream)
            text = ""
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
            
            if not text:
                raise HTTPException(status_code=400, detail="Could not extract any text from the PDF.")
            return text
            
        elif file.content_type == "text/plain":
            # It's a plain text file, so decode it normally
            return contents.decode("utf-8")
            
        else:
            # If it's not a supported file type, reject it
            raise HTTPException(
                status_code=415, 
                detail=f"Unsupported file type: '{file.content_type}'. Please upload a PDF or a plain text file."
            )

    except HTTPException as e:
        # Re-raise known HTTP exceptions
        raise e
    except Exception as e:
        # Catch any other errors during file processing
        raise HTTPException(status_code=500, detail=f"Could not read or process the file: {e}")

def generate_mindmap_structure(text_content: str) -> str:
    """Uses Gemini to generate a mind map structure in Graphviz DOT format."""
    model = genai.GenerativeModel('gemini-1.5-flash')
    
    # A concise prompt to get the desired output format
    prompt = f"""
    Analyze the following text and generate a mind map structure representing the key concepts, relationships, and hierarchies.
    Your output MUST be ONLY the mind map content in the Graphviz DOT language format.
    Do not include any explanation, titles, or markdown formatting like ```dot ... ```.
    The main topic should be the central node. Use different colors for different levels of nodes if possible.

    Example format:
    digraph MindMap {{
        graph [bgcolor="transparent"];
        node [style=filled, shape=box, fontname="Helvetica", penwidth=2];
        edge [penwidth=1.5];
        "Main Topic" [fillcolor="#FFDDC1"];
        "Sub-Topic 1" [fillcolor="#D4E6F1"];
        "Main Topic" -> "Sub-Topic 1";
    }}

    Here is the text to analyze:
    ---
    {text_content[:4000]} 
    ---
    """
    try:
        response = model.generate_content(prompt)
        # Clean up the response to ensure it's valid DOT format
        dot_string = response.text.strip().replace("```dot", "").replace("```", "")
        return dot_string
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI model failed to generate mind map: {e}")


def create_mindmap_image(dot_string: str, output_path: str) -> str:
    """Renders a DOT string into a PNG image using Graphviz."""
    try:
        # Create graph from DOT string
        graph = graphviz.Source(dot_string)
        # Render the graph to a file, specifying format and output path
        # The filename will be the output_path without the extension
        output_filename_without_ext = os.path.splitext(output_path)[0]
        graph.render(output_filename_without_ext, format='png', cleanup=True)
        return f"{output_filename_without_ext}.png"
    except graphviz.backend.execute.CalledProcessError as e:
        raise HTTPException(status_code=500, detail=f"Graphviz failed to render image. Ensure it's installed and check DOT syntax. Error: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create mind map image: {e}")


@router.post("/generate-mindmap")
async def generate_mindmap( file: UploadFile | None = File(None),
    link: str | None = Form(None)):
    if not file and not link:
        print("no file or link")
        raise HTTPException(status_code=400, detail="Please provide a file or a link.")

    # --- Your mind map generation logic goes here ---
    # For now, we'll just return a success message
    
    text_content = ""
    if file:
        text_content = await get_text_from_file(file)
    elif link:
        text_content = get_text_from_link(link)
    
    if not text_content:
        raise HTTPException(status_code=400, detail="Could not extract any text content.")
    
    # 1. Generate the mind map structure (DOT language) using the AI
    dot_structure = generate_mindmap_structure(text_content)
    print(dot_structure)
    # 2. Create the PNG image from the DOT structure
    # Generate a unique filename to avoid conflicts
    unique_id = uuid.uuid4()
    output_image_path = f"temp_images/{unique_id}.png"
    print(output_image_path)
    
    final_path = create_mindmap_image(dot_structure, output_image_path)
    print(final_path)
    # 3. Return the generated PNG file to the frontend
    # The file will be automatically cleaned up by FastAPI after the response is sent.
    return FileResponse(
        path=final_path,
        media_type='image/png',
        filename='mindmap.png'
    )
