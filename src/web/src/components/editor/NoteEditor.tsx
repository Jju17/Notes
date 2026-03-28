import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { useEffect, useCallback, useRef } from 'react';
import { EditorToolbar } from './EditorToolbar';
import { Note } from '../../types';

interface NoteEditorProps {
  note: Note | null;
  onSave: (content: string, plainText: string, title: string) => void;
  readOnly?: boolean;
}

export function NoteEditor({ note, onSave, readOnly = false }: NoteEditorProps) {
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  const editor = useEditor({
    extensions: [
      StarterKit,
      Image,
      Underline,
      Highlight,
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder: 'Start typing your note...' }),
    ],
    editable: !readOnly,
    content: note?.content ? JSON.parse(note.content) : '',
    onUpdate: ({ editor }) => {
      // Auto-save with debounce
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        const json = JSON.stringify(editor.getJSON());
        const text = editor.getText();
        const title = extractTitle(editor.getJSON());
        onSave(json, text, title);
      }, 1000);
    },
  });

  useEffect(() => {
    if (editor && note?.content) {
      try {
        const parsed = JSON.parse(note.content);
        if (JSON.stringify(editor.getJSON()) !== note.content) {
          editor.commands.setContent(parsed);
        }
      } catch {
        editor.commands.setContent(note.content);
      }
    } else if (editor && !note) {
      editor.commands.clearContent();
    }
  }, [note?.id]);

  useEffect(() => {
    if (editor) {
      editor.setEditable(!readOnly);
    }
  }, [readOnly, editor]);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, []);

  const addImage = useCallback(() => {
    const url = window.prompt('Enter image URL:');
    if (url && editor) {
      editor.chain().focus().setImage({ src: url }).run();
    }
  }, [editor]);

  if (!editor) return null;

  return (
    <div className="note-editor">
      {!readOnly && <EditorToolbar editor={editor} onAddImage={addImage} />}
      <EditorContent editor={editor} className="editor-content" />
    </div>
  );
}

function extractTitle(doc: any): string {
  if (doc?.content) {
    for (const node of doc.content) {
      if (node.type === 'heading' || node.type === 'paragraph') {
        const text = node.content?.map((c: any) => c.text || '').join('') || '';
        if (text.trim()) return text.trim().substring(0, 100);
      }
    }
  }
  return 'Untitled';
}
