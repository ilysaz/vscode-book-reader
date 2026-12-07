<template>
  <Transition>
    <div id="disguise-code-interface" class="disguise-code-interface" v-show="codeDisguise && !active">
      <!-- Main content area -->
      <div class="disguise-main-content">
        <!-- Line numbers area -->
        <div id="disguise-line-numbers" class="disguise-line-numbers">
          <div v-for="i in codeLines.length" class="disguise-line-number" :dataLine="i">
            {{ i }}
          </div>
        </div>
        <!-- Code content area -->
        <div class="disguise-code-content vscode-tokens-styles">
          <div v-for="(row, index) in codeLines" class="disguise-code-line" :dataLine="index + 1">
            <span :class="c" v-for="{ c, v } in row">{{ v }}</span>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>
<script setup>
import useDisguise from '@/hooks/useDisguise'
const { active, codeDisguise, codeLines } = useDisguise()
</script>
<style scoped>
.v-enter-active,
.v-leave-active {
  transition: opacity 0.3s ease-out;
}

.v-enter-from,
.v-leave-to {
  opacity: 0;
}

.disguise-code-interface {
  /* Main container of the disguise code interface */
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: var(--vscode-editor-background, #fff);
  z-index: 10000;
  font-family: var(--vscode-editor-font-family, 'Consolas', 'Courier New', monospace);
  font-size: var(--vscode-editor-font-size, 14px);
  color: var(--vscode-editor-foreground, #cccccc);
  overflow: hidden;
}

/* Content area: line numbers and code lay out side by side with floats */
.disguise-main-content {
  display: block;
  height: 100%;
  overflow: auto;
  scroll-behavior: smooth;
  position: relative;
  background-color: var(--vscode-editor-background, #fff);
}

.disguise-line-numbers,
.disguise-code-content {
  float: left;
  display: flex;
  flex-direction: column;
  background-color: var(--vscode-editor-background, #fff);
  line-height: 19px;
  box-sizing: border-box;
}

/* Line numbers column */
.disguise-line-numbers {
  width: 50px;
  border-right: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.35));
  padding: 8px 4px 8px 8px;
  font-size: 13px;
  color: var(--vscode-editorLineNumber-foreground, #808080);
  text-align: right;
  user-select: none;
  position: relative;
}

/* Code content area */
.disguise-code-content {
  width: calc(100% - 50px);
  padding: 8px 16px;
  font-family: var(--vscode-editor-font-family, 'Consolas', 'Courier New', monospace);
  font-size: var(--vscode-editor-font-size, 14px);
  word-wrap: break-word;
  overflow-wrap: break-word;
  white-space: pre-wrap;
}

/* Clear floats */
.disguise-main-content::after {
  content: '';
  display: table;
  clear: both;
}

/* Line number style */
.disguise-line-number {
  display: block;
  height: 19px;
  line-height: 19px;
  min-height: 19px;
  position: relative;
}

/* Code line style */
.disguise-code-line {
  line-height: 19px;
  min-height: 19px;
  white-space: pre-wrap;
  word-wrap: break-word;
  overflow-wrap: break-word;
  position: relative;
}

/* VS Code syntax highlighting disguise styles */
.mtk1 {
  color: #d4d4d4;
}

.mtk4 {
  color: #6a9955;
}

.mtk5 {
  color: #569cd6;
}

.mtk7 {
  color: #646695;
}

.mtk8 {
  color: #d7ba7d;
}

.mtk9 {
  color: #9cdcfe;
}

.mtk10 {
  color: #f44747;
}

.mtk11 {
  color: #ce9178;
}

.mtk12 {
  color: #6796e6;
}

.mtk13 {
  color: #808080;
}

.mtk14 {
  color: #d16969;
}

.mtk15 {
  color: #dcdcaa;
}

.mtk16 {
  color: #4ec9b0;
}

.mtk17 {
  color: #c586c0;
}

.mtk18 {
  color: #4fc1ff;
}

.mtk19 {
  color: #c8c8c8;
}

</style>
