# Amaha Chatbot - Enhanced Features

## Overview
The Amaha chatbot now includes advanced ChatGPT-6-like capabilities with comprehensive multimodal support, persistent memory, and multilingual conversation.

## ✨ Key Features

### 1. **Voice Input & Output (Speech-to-Text & Text-to-Speech)**
- **Voice Input**: Click the microphone button or use keyboard shortcuts to speak your health questions
- **Voice Output**: Enable TTS (Text-to-Speech) to hear responses in your selected language
- **Multi-language Support**: Works with English, Hindi, Telugu, Urdu, Arabic, French, and Kiswahili
- **Real-time Recognition**: See your words transcribed as you speak

**How to Use:**
1. Click the microphone icon 🎤 in the chat input area
2. Speak your question clearly
3. The system will automatically transcribe and send your message
4. Toggle the speaker icon 🔊 to enable/disable voice responses

### 2. **Text Chat with Markdown Support**
- Rich text formatting with **bold**, *italic*, and `code` support
- Bullet points and numbered lists
- Code blocks with syntax preservation
- Links and structured responses
- Streaming responses for real-time interaction

### 3. **Image Upload & Analysis**
- **Multiple Upload Methods**:
  - Click the 📷 image button to browse and select images
  - Paste images directly with Ctrl+V / Cmd+V
  - Drag and drop images into the chat
- **Supported Formats**: JPEG, PNG, GIF, WebP, etc.
- **Preview**: See attached images before sending
- **Analysis**: AI can describe and analyze health-related images
- **History**: Images are saved with conversations for future reference

**Use Cases:**
- Upload photos of rashes, wounds, or skin conditions
- Share medical test reports or lab results
- Send prescription images for medication review
- Attach symptom documentation (e.g., swelling, discoloration)

**How to Use:**
1. Click the 📷 button in the chat input
2. Select one or multiple images (max 10MB each)
3. Add optional text description
4. Send to get AI analysis

### 4. **Persistent Conversation History**
- **Infinite Memory**: All conversations are saved to the database
- **Resume Anytime**: Pick up exactly where you left off, even after days
- **Cross-Session Context**: The AI remembers details from previous conversations
- **Conversation Management**: View, search, and delete old conversations
- **RNN-Style Compression**: Long conversations are intelligently summarized to maintain context without overwhelming the model

**Features:**
- Conversation sidebar with preview
- Search through past conversations
- Delete conversations you no longer need
- Automatic memory summarization for long chats

### 5. **Multi-Language Support**
- **7 Languages Supported**:
  - 🇬🇧 English
  - 🇮🇳 Hindi (हिंदी)
  - 🇮🇳 Telugu (తెలుగు)
  - 🇵🇰 Urdu (اردو)
  - 🇸🇦 Arabic (العربية)
  - 🇫🇷 French (Français)
  - 🌍 Kiswahili

- **Natural Responses**: AI responds in the same language you write in
- **Mixed Language**: Can understand code-switching and mixed language queries
- **Voice Support**: Each language has native TTS voices

**How to Change Language:**
1. Use the language dropdown in the chat sidebar
2. Or simply type/speak in your preferred language
3. The AI automatically detects and responds in that language

### 6. **Patient Context Integration**
- If a patient is selected, the AI has access to:
  - Latest vital signs (blood pressure, heart rate, temperature, etc.)
  - Patient demographics (age, sex, location)
  - Medical history and conditions
- Personalized health advice based on patient data
- Contextual responses that reference recent observations

### 7. **Smart Features**
- **Typing Indicators**: See when the AI is "thinking"
- **Quick Chips**: Common health questions for fast access
- **Time Stamps**: Track when messages were sent
- **Status Indicators**: Online/typing/processing status
- **Reliability Scoring**: Each response includes a confidence indicator

## 🚀 Technical Architecture

### Backend Enhancements
1. **Image Upload Endpoint** (`POST /api/chat/upload-image`)
   - Accepts multipart file uploads
   - Base64 encoding for storage
   - 10MB size limit per image
   - Validation for image file types

2. **Enhanced Stream Endpoint** (`POST /api/chat/stream`)
   - Accepts `images` array in request
   - Stores image references in database
   - Integrates with Groq's vision models (when available)
   - Maintains streaming for real-time responses

3. **Database Schema Updates**
   - Added `images` column (TEXT): Comma-separated base64 or URLs
   - Added `image_analysis` column (TEXT): AI analysis results
   - Backward compatible with existing data

### Frontend Enhancements
1. **JavaScript Functions**:
   - `triggerImageUpload()`: Opens file picker
   - `handleImageSelection()`: Processes selected files
   - `fileToBase64()`: Converts images to base64
   - `updateImagePreview()`: Shows attached images
   - `removeAttachedImage()`: Removes before sending
   - `openImageModal()`: Full-screen image viewer
   - `handlePaste()`: Clipboard image support

2. **CSS Styling**:
   - `.image-btn`: Image upload button
   - `.image-preview-container`: Shows attached images
   - `.image-preview-item`: Individual preview tiles
   - `.msg-images`: Images in chat bubbles
   - `.image-modal`: Full-screen image viewer

## 📋 Usage Examples

### Example 1: Text + Image Query
```
User: [Uploads image of rash] "I noticed this rash on my arm. What could it be?"
Amaha: "Based on the image, I can see a red, slightly raised rash with scattered patches. 
This could be contact dermatitis, eczema, or an allergic reaction. Here are my recommendations..."
```

### Example 2: Voice Input
```
User: [Speaking] "मुझे सिरदर्द और बुखार है" (I have headache and fever)
Amaha: [In Hindi] "सिरदर्द और बुखार सामान्य लक्षण हो सकते हैं। कृपया बताएं कि यह कब से है..."
```

### Example 3: Continuing Previous Conversation
```
User: "Remember that rash we discussed last week?"
Amaha: "Yes, you showed me the rash on your arm. We discussed it might be contact dermatitis. 
How is it doing now? Have you noticed any changes?"
```

## 🔒 Privacy & Security

- **Image Storage**: Images are stored as base64 in the database (not on external servers)
- **User Isolation**: Each user can only access their own conversations and images
- **JWT Authentication**: All endpoints require valid authentication
- **Size Limits**: 10MB per image to prevent abuse
- **HTTPS**: All data transmitted over secure connections

## 🛠️ Configuration

### Environment Variables
```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.3-70b-versatile
```

### Image Settings
- Max file size: 10MB per image
- Supported formats: image/jpeg, image/png, image/gif, image/webp
- Storage: Base64 encoded in SQLite database

## 📱 Mobile Optimization

- Touch-friendly buttons and controls
- Responsive image preview
- Mobile camera integration
- Optimized for small screens
- Swipe gestures for navigation

## 🔮 Future Enhancements

1. **Vision Model Integration**: Direct integration with Groq's vision models for image analysis
2. **Audio Messages**: Record and send voice messages
3. **Video Support**: Upload short video clips
4. **OCR**: Extract text from images (prescriptions, reports)
5. **Image Annotation**: Draw on images to highlight areas of concern
6. **Export Conversations**: Download chat history as PDF
7. **Shared Conversations**: Share specific conversations with doctors

## 📄 API Documentation

### Upload Image
```http
POST /api/chat/upload-image
Content-Type: multipart/form-data
Authorization: Bearer <token>

file: <image_file>

Response:
{
  "base64": "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
  "filename": "rash.jpg",
  "size": 245678
}
```

### Send Message with Images
```http
POST /api/chat/stream
Content-Type: application/json
Authorization: Bearer <token>

{
  "conversation_id": "1234567890",
  "messages": [
    {"role": "user", "content": "What is this?"}
  ],
  "language": "en",
  "patient_id": "patient-123",
  "images": ["data:image/jpeg;base64,..."]
}

Response: Server-Sent Events (streaming)
```

## 🐛 Troubleshooting

### Images Not Uploading
- Check file size (must be < 10MB)
- Ensure file type is supported
- Verify authentication token is valid

### Voice Not Working
- Enable microphone permissions in browser
- Check if browser supports Web Speech API
- Ensure HTTPS connection (required for microphone)

### Language Not Switching
- Refresh the page
- Check language selection dropdown
- Clear browser cache

## 📚 Documentation References

- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
- [File API](https://developer.mozilla.org/en-US/docs/Web/API/File)
- [Groq API Documentation](https://console.groq.com/docs)
- [FastAPI File Uploads](https://fastapi.tiangolo.com/tutorial/request-files/)

---

**Version**: 2.0.0  
**Last Updated**: 2024  
**Maintained By**: Adaptive Health Intelligence System Team
