import type { Monaco } from "@monaco-editor/react";
import type { editor, Position } from "monaco-editor";

const configured = new WeakSet<object>();
const keywords = "False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case".split(" ");
const builtins = "abs all any bin bool breakpoint bytearray bytes callable chr classmethod complex dict dir divmod enumerate filter float format frozenset getattr hasattr hash help hex id input int isinstance issubclass iter len list map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip __import__".split(" ");
const snippets = [
  { label: "def", detail: "Function definition", insertText: "def ${1:name}(${2}):\n\t${0:pass}" },
  { label: "for", detail: "For loop", insertText: "for ${1:item} in ${2:items}:\n\t${0:pass}" },
  { label: "if", detail: "If statement", insertText: "if ${1:condition}:\n\t${0:pass}" },
  { label: "class", detail: "Class definition", insertText: "class ${1:Name}:\n\t${0:pass}" },
  { label: "try", detail: "Try / except", insertText: "try:\n\t${1:pass}\nexcept ${2:Exception} as ${3:error}:\n\t${0:pass}" },
];

export const MONACO_THEMES = { dark: "interviewos-dark", light: "interviewos-light" } as const;

/** Register once per Monaco instance, even when several editors are mounted. */
export function configureEditorAssistance(monaco: Monaco) {
  if (configured.has(monaco)) return;
  configured.add(monaco);
  monaco.editor.defineTheme(MONACO_THEMES.dark, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "", foreground: "e2ece6", background: "0d1419" },
      { token: "comment", foreground: "809a91", fontStyle: "italic" },
      { token: "keyword", foreground: "7dd3fc" },
      { token: "keyword.flow", foreground: "93c5fd" },
      { token: "string", foreground: "f2b880" },
      { token: "string.escape", foreground: "fcd34d" },
      { token: "number", foreground: "c9f27b" },
      { token: "number.hex", foreground: "86efac" },
      { token: "type", foreground: "6ee7b7" },
      { token: "tag", foreground: "86efac" },
      { token: "delimiter", foreground: "9fb5ac" },
      { token: "invalid", foreground: "fb7185" },
    ],
    colors: {
      "editor.background": "#0d1419",
      "editor.foreground": "#e2ece6",
      "editorCursor.foreground": "#c9f27b",
      "editor.lineHighlightBackground": "#141f25",
      "editor.lineHighlightBorder": "#1d2c32",
      "editor.selectionBackground": "#2a4536",
      "editor.inactiveSelectionBackground": "#1d3028",
      "editorLineNumber.foreground": "#4d6460",
      "editorLineNumber.activeForeground": "#c9f27b",
      "editorIndentGuide.background1": "#1d2b31",
      "editorIndentGuide.activeBackground1": "#3b564b",
      "editorWidget.background": "#141e23",
      "editorWidget.border": "#29363c",
      "editorSuggestWidget.background": "#121b20",
      "editorSuggestWidget.border": "#29363c",
      "editorSuggestWidget.selectedBackground": "#233626",
      "editorSuggestWidget.highlightForeground": "#c9f27b",
      "editorHoverWidget.background": "#141e23",
      "editorHoverWidget.border": "#2d3f42",
      "editorGutter.background": "#0d1419",
      "scrollbarSlider.background": "#2b3c4180",
      "scrollbarSlider.hoverBackground": "#3d555baa",
      "scrollbarSlider.activeBackground": "#4d6a63cc",
    },
  });
  monaco.editor.defineTheme(MONACO_THEMES.light, {
    base: "vs",
    inherit: true,
    rules: [
      { token: "", foreground: "1f2d26", background: "f7f9f7" },
      { token: "comment", foreground: "526659", fontStyle: "italic" },
      { token: "keyword", foreground: "0b62a8" },
      { token: "keyword.flow", foreground: "7a3bb0" },
      { token: "string", foreground: "9a4a0a" },
      { token: "string.escape", foreground: "8a5a00" },
      { token: "number", foreground: "2f6d1c" },
      { token: "number.hex", foreground: "1f7040" },
      { token: "type", foreground: "0f6b5c" },
      { token: "tag", foreground: "1f7040" },
      { token: "annotation", foreground: "8f5200" },
      { token: "delimiter", foreground: "4d6057" },
      { token: "invalid", foreground: "c02440" },
    ],
    colors: {
      "editor.background": "#f7f9f7",
      "editor.foreground": "#1f2d26",
      "editorCursor.foreground": "#38650f",
      "editor.lineHighlightBackground": "#eef3ee",
      "editor.lineHighlightBorder": "#e0e8e1",
      "editor.selectionBackground": "#cfe5bb",
      "editor.inactiveSelectionBackground": "#e0ecd5",
      "editorLineNumber.foreground": "#7d8f85",
      "editorLineNumber.activeForeground": "#38650f",
      "editorIndentGuide.background1": "#dbe3dd",
      "editorIndentGuide.activeBackground1": "#a9b8ae",
      "editorBracketHighlight.foreground1": "#7d5700",
      "editorBracketHighlight.foreground2": "#a22e9c",
      "editorBracketHighlight.foreground3": "#0a66b5",
      "editorBracketHighlight.unexpectedBracket.foreground": "#c02440",
      "editorWidget.background": "#ffffff",
      "editorWidget.border": "#d5ded7",
      "editorSuggestWidget.background": "#ffffff",
      "editorSuggestWidget.border": "#d5ded7",
      "editorSuggestWidget.selectedBackground": "#dcebcd",
      "editorSuggestWidget.selectedForeground": "#15211b",
      "editorSuggestWidget.highlightForeground": "#38650f",
      "editorSuggestWidget.focusHighlightForeground": "#38650f",
      "editorHoverWidget.background": "#ffffff",
      "editorHoverWidget.border": "#d5ded7",
      "editorGutter.background": "#f7f9f7",
      "scrollbarSlider.background": "#a9b8ae80",
      "scrollbarSlider.hoverBackground": "#8aa096aa",
      "scrollbarSlider.activeBackground": "#6b7a72cc",
    },
  });
  monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({ noSyntaxValidation: false, noSemanticValidation: false });
  monaco.languages.typescript.javascriptDefaults.setCompilerOptions({ allowJs: true, checkJs: true, allowNonTsExtensions: true, noEmit: true, target: monaco.languages.typescript.ScriptTarget.Latest });
  monaco.languages.registerCompletionItemProvider("python", {
    provideCompletionItems(model: editor.ITextModel, position: Position) {
      const word = model.getWordUntilPosition(position);
      const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn };
      return { suggestions: [
        ...keywords.map(label => ({ label, kind: monaco.languages.CompletionItemKind.Keyword, insertText: label, range })),
        ...builtins.map(label => ({ label, kind: monaco.languages.CompletionItemKind.Function, detail: "Python built-in", insertText: label, range })),
        ...snippets.map(snippet => ({ ...snippet, label: `${snippet.label} (snippet)`, filterText: snippet.label, kind: monaco.languages.CompletionItemKind.Snippet, insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet, range })),
      ] };
    },
  });
}
