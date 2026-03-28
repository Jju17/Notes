import { useState } from 'react';
import { Mic, MicOff, Wand2, Loader2 } from 'lucide-react';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { aiApi } from '../../services/api';

interface VoiceInputProps {
  onInsert: (text: string) => void;
}

export function VoiceInput({ onInsert }: VoiceInputProps) {
  const { isRecording, audioBlob, startRecording, stopRecording, clearRecording } = useVoiceRecorder();
  const [transcript, setTranscript] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);

  const handleTranscribe = async () => {
    if (!audioBlob) return;
    setIsTranscribing(true);
    try {
      const { transcript } = await aiApi.transcribe(audioBlob);
      setTranscript(transcript);
    } catch (err) {
      console.error('Transcription failed:', err);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleRewrite = async () => {
    if (!transcript) return;
    setIsRewriting(true);
    try {
      const { rewritten } = await aiApi.rewrite(transcript);
      setTranscript(rewritten);
    } catch (err) {
      console.error('Rewrite failed:', err);
    } finally {
      setIsRewriting(false);
    }
  };

  const handleInsert = () => {
    if (transcript) {
      onInsert(transcript);
      setTranscript('');
      clearRecording();
    }
  };

  return (
    <div className="voice-input">
      <div className="voice-controls">
        <button
          className={`voice-btn ${isRecording ? 'recording' : ''}`}
          onClick={isRecording ? stopRecording : startRecording}
          title={isRecording ? 'Stop recording' : 'Start recording'}
        >
          {isRecording ? <MicOff size={20} /> : <Mic size={20} />}
          {isRecording ? 'Stop' : 'Record'}
        </button>

        {audioBlob && !transcript && (
          <button
            className="voice-btn"
            onClick={handleTranscribe}
            disabled={isTranscribing}
          >
            {isTranscribing ? <Loader2 size={20} className="spin" /> : 'Transcribe'}
          </button>
        )}

        {transcript && (
          <>
            <button
              className="voice-btn"
              onClick={handleRewrite}
              disabled={isRewriting}
              title="AI Rewrite"
            >
              {isRewriting ? <Loader2 size={20} className="spin" /> : <Wand2 size={20} />}
              Rewrite
            </button>
            <button className="voice-btn primary" onClick={handleInsert}>
              Insert
            </button>
          </>
        )}
      </div>

      {transcript && (
        <div className="voice-transcript">
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={4}
            placeholder="Transcribed text will appear here..."
          />
        </div>
      )}
    </div>
  );
}
