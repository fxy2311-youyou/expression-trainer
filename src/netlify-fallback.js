// src/netlify-fallback.js
// 在 Netlify / 浏览器中提供一个最小的 window.api fallback，模拟必要接口。
// 目的是避免 app.js 中直接调用 Electron IPC 导致错误，并提供简单的 analyze/save 功能。

(function () {
  if (window.api) return;

  const vagueWords = ['开心','难过','害怕','生气','不舒服','很好','很多','很快','很大','很小','好看','不好','喜欢','讨厌','觉得','想想'];
  const fillerRe = /(嗯|啊|呃|额|那个|就是|然后|这个|对吧|是吧|反正|基本上)/g;
  const hedgeRe = /(可能|也许|大概|应该|我觉得|好像|似乎|或许|不一定|差不多|感觉)/g;

  function findMatches(text, re) {
    const list = [];
    let m;
    while ((m = re.exec(text)) !== null) {
      list.push({ word: m[1] || m[0], index: m.index });
    }
    return list;
  }

  function findVague(text) {
    const list = [];
    vagueWords.forEach(w => {
      if (text.includes(w)) {
        list.push({ word: w, alternatives: [`更具体的${w}示例1`, `更具体的${w}示例2`] });
      }
    });
    return list;
  }

  function countWords(text) {
    // 简单按空白分词
    return text.trim() ? text.trim().split(/\s+|(?=[。！？，；、])/u).filter(Boolean).length : 0;
  }

  window.api = {
    openSettings() { alert('设置窗口（浏览器模式）：原生设置在 Electron 中可用。'); },
    openPromptEditor() { alert('Prompt 编辑器（浏览器模式）。'); },

    initASR() {
      // 浏览器暂不支持本地 Sherpa-ONNX；返回 success:true 以允许 UI 继续（录音会被忽略）
      return Promise.resolve({ success: true });
    },

    feedAudio(/*samples*/) {
      // 在浏览器上不做 ASR：返回 null 表示没有新识别结果
      return Promise.resolve(null);
    },

    stopASR() {
      return Promise.resolve({ success: true });
    },

    analyzeText(text = '') {
      // 返回与 app.js 兼容的结构
      const fillers = findMatches(text, fillerRe).map(x => ({ word: x.word }));
      const hedges = findMatches(text, hedgeRe).map(x => ({ word: x.word }));
      const vague = findVague(text);
      const totalWords = countWords(text);
      return Promise.resolve({
        fillers,
        hedges,
        vagueWords: vague,
        totalWords
      });
    },

    getRealtimeFeedback(fullText = '') {
      // 生成一些简单的实时反馈（演示用）
      const tips = [];
      if (fullText.length < 30) tips.push('说多一点，我会基于上下文给你建议。');
      if (fillerRe.test(fullText)) tips.push('检测到填充词：尝试在停顿处深呼吸。');
      if (hedgeRe.test(fullText)) tips.push('检测到犹豫语气：尝试把“可能”替换为更直接的表述。');
      // 返回字符串形式（app.js 会用 split('\n')）
      return Promise.resolve({ success: true, feedback: tips.join('\n') || '✓ 表达良好' });
    },

    getFinalReport({ fullText = '', stats = {} } = {}) {
      // 生成简单 markdown 报告并返回
      const md = [
        `# 表达训练报告`,
        ``,
        `**时长**: ${stats.duration || 0} 秒`,
        `**总字数**: ${stats.totalWords || 0}`,
        `**填充词**: ${stats.fillers || 0}`,
        `**犹豫词**: ${stats.hedges || 0}`,
        `**笼统词**: ${stats.vagueWords || 0}`,
        `---`,
        `## 建议`,
        `- 保持语速稳定，减少“嗯/啊”等填充词。`,
        `- 遇到笼统词请尝试更具体的描述。`,
        `---`,
        `## 完整原文`,
        '',
        fullText || '(空)'
      ].join('\n');

      return Promise.resolve({ success: true, report: md });
    },

    saveFile(markdown = '', filename = 'report.md') {
      try {
        const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        return Promise.resolve({ success: true });
      } catch (e) {
        return Promise.resolve({ success: false, error: e.message });
      }
    }
  };
})();
