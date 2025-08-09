import React from 'react';
import Editor, { Monaco } from '@monaco-editor/react';

interface PythonEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  height?: string;
  placeholder?: string;
}

export const PythonEditor: React.FC<PythonEditorProps> = ({
  value,
  onChange,
  disabled = false,
  height = "100%",
  placeholder = "",
}) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleEditorDidMount = (editor: any, monaco: Monaco) => {

    console.log('Python editor mounted');

    // Configure Python-specific settings
    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: true,
      noSyntaxValidation: true, 
    });

    // Set up Python intellisense and autocompletion
    monaco.languages.registerCompletionItemProvider('python', {
      provideCompletionItems: (model, position) => {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn
        };

        const suggestions = [
          // Task API completions
          {
            label: 'task.inputs',
            kind: monaco.languages.CompletionItemKind.Property,
            insertText: 'task.inputs',
            documentation: 'Access input datasets for this task',
            range: range
          },
          {
            label: 'task.output',
            kind: monaco.languages.CompletionItemKind.Property,
            insertText: 'task.output(${1:dataframe})',
            documentation: 'Provide dataframe output for this task',
            range: range
          },
          {
            label: 'DataframeDataset',
            kind: monaco.languages.CompletionItemKind.Class,
            insertText: 'DataframeDataset(name="${1:Dataset Name}", description="${2:Dataset description}", data=${3:df})',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Create a new DataframeDataset',
            range: range
          },
          {
            label: 'import pandas as pd',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: 'import pandas as pd',
            documentation: 'Import pandas library',
            range: range
          },
          {
            label: 'import numpy as np',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: 'import numpy as np',
            documentation: 'Import numpy library',
            range: range
          },
          {
            label: 'pd.DataFrame',
            kind: monaco.languages.CompletionItemKind.Class,
            insertText: 'pd.DataFrame({\\n    "${1:column}": [${2:values}]\\n})',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Create a pandas DataFrame',
            range: range
          },
          {
            label: 'pd.read_csv',
            kind: monaco.languages.CompletionItemKind.Function,
            insertText: 'pd.read_csv("${1:file_path}")',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Read CSV file into DataFrame',
            range: range
          },
          {
            label: 'print',
            kind: monaco.languages.CompletionItemKind.Function,
            insertText: 'print(${1:"message"})',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Print to console',
            range: range
          }
        ];

        return { suggestions };
      }
    });

    // Add custom hover provider for Task API
    monaco.languages.registerHoverProvider('python', {
      provideHover: (model, position) => {
        const word = model.getWordAtPosition(position);
        if (!word) return;

        const hoverTexts: Record<string, string> = {
          'task': 'The main task object providing access to inputs and other task utilities',
          'inputs': 'List of input datasets available to this task',
          'output': 'Set the output for this task, typically a DataFrameDataset',
          'DataframeDataset': 'Class for creating new datasets with name, description, and data',
        };

        const hoverText = hoverTexts[word.word];
        if (hoverText) {
          return {
            range: new monaco.Range(
              position.lineNumber,
              word.startColumn,
              position.lineNumber,
              word.endColumn
            ),
            contents: [
              { value: `**${word.word}**` },
              { value: hoverText }
            ]
          };
        }
      }
    });

    // Configure editor options
    editor.updateOptions({
      fontSize: 12,
      lineHeight: 20,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      lineNumbers: 'on',
      folding: true,
      bracketMatching: 'always',
      autoIndent: 'full',
      formatOnPaste: true,
      formatOnType: true,
      renderWhitespace: 'selection',
      renderControlCharacters: false,
      renderIndentGuides: true,
      selectOnLineNumbers: true,
      matchBrackets: 'always',
      readOnly: disabled
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyF, () => {
      // Format document
      editor.getAction('editor.action.formatDocument')?.run();
    });
  };

  const handleEditorChange = (value: string | undefined) => {
    if (value !== undefined) {
      onChange(value);
    }
  };

  return (
    <>
      <Editor
        height={height}
        defaultLanguage="python"
        value={value}
        onChange={handleEditorChange}
        onMount={handleEditorDidMount}
        theme="vs-light"
        options={{
          readOnly: disabled,
          automaticLayout: true,
          fontSize: 12,
          padding: {
            top: 10,
            bottom: 10,
          },
          scrollbar: {
            vertical: 'auto',
            horizontal: 'auto',
            useShadows: false,
            verticalHasArrows: false,
            horizontalHasArrows: false,
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8 
          }
        }}
        loading={
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-gray-600">Loading editor...</span>
          </div>
        }
      />
      {!value && placeholder && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="p-4 text-gray-400 font-mono text-sm leading-5">
            {placeholder}
          </div>
        </div>
      )}
    </>
  );
};
