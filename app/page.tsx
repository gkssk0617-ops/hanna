"use client";

import { useState } from "react";

export default function Home() {
  const [showModal, setShowModal] = useState(false);

  // Example educational features that teachers can build
  const exampleFeatures = [
    {
      emoji: "💡",
      title: "맞춤형 학습 퀴즈",
      description: "학생들의 흥미를 유발할 수 있는 다지선다 퀴즈나 단답형 질문을 직접 만들어 보세요.",
    },
    {
      emoji: "⏱️",
      title: "수업 타이머 & 카운트다운",
      description: "모둠 활동이나 시험 진행 시 학생들의 집중도를 높이는 직관적인 타이머를 설계해 보세요.",
    },
    {
      emoji: "🎲",
      title: "발표자 랜덤 추첨기",
      description: "공정하고 재미있게 수업 발표자를 선정하는 랜덤 추첨 시스템을 손쉽게 추가해 보세요.",
    },
  ];

  return (
    <div className="relative min-h-[calc(100vh-8rem)] flex flex-col items-center justify-center px-4 overflow-hidden bg-zinc-50 dark:bg-zinc-950 transition-colors duration-300">
      
      {/* Background Glowing Blobs */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-72 h-72 sm:w-96 sm:h-96 bg-indigo-500/10 dark:bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-72 h-72 sm:w-96 sm:h-96 bg-purple-500/10 dark:bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Hero Content */}
      <div className="relative z-10 max-w-4xl mx-auto text-center py-12 sm:py-20">
        
        {/* Badge */}
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300 border border-indigo-200/30 mb-6 animate-pulse">
          🚀 Next.js + Tailwind CSS 초급자 템플릿
        </span>

        {/* Hero Title */}
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-zinc-900 dark:text-white mb-6">
          나만의{" "}
          <span className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 bg-clip-text text-transparent">
            교육용 웹앱
          </span>{" "}
          만들기
        </h1>

        {/* Hero Description */}
        <p className="max-w-2xl mx-auto text-base sm:text-lg text-zinc-600 dark:text-zinc-400 mb-10 leading-relaxed">
          선생님과 학생이 교실에서 바로 쓸 수 있는 수업 도구를 직접 만들고 배포해 보세요! 
          어려운 백엔드나 데이터베이스 연동 없이도, 이 보일러플레이트 코드 하나로 나만의 아이디어를 브라우저 위에 손쉽게 그려낼 수 있습니다.
        </p>

        {/* Hero Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
          <button
            onClick={() => setShowModal(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 text-base font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-lg hover:shadow-indigo-500/20 hover:scale-102 active:scale-98 transition-all duration-300 cursor-pointer"
          >
            ✨ 기능 추가하기 (체험)
          </button>
          
          <a
            href="https://github.com/gkssk0617-ops/hanna"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 text-base font-semibold text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-850 rounded-xl transition-all duration-250"
          >
            📖 GitHub 저장소
          </a>
        </div>

        {/* Examples Section */}
        <div id="features" className="text-left max-w-4xl mx-auto border-t border-zinc-200/50 dark:border-zinc-800/50 pt-12">
          <h2 className="text-2xl font-bold text-zinc-950 dark:text-white mb-8 text-center sm:text-left">
            🛠️ 구현해 볼 수 있는 기능 예시
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {exampleFeatures.map((item, idx) => (
              <div 
                key={idx} 
                className="group p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/50 dark:border-zinc-800/50 hover:border-indigo-500/30 dark:hover:border-indigo-500/20 hover:shadow-xl hover:shadow-zinc-200/10 dark:hover:shadow-black/20 hover:-translate-y-1 transition-all duration-300"
              >
                <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-zinc-50 dark:bg-zinc-800 text-2xl mb-4 group-hover:scale-110 transition-transform duration-300">
                  {item.emoji}
                </div>
                <h3 className="text-lg font-bold text-zinc-950 dark:text-zinc-50 mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Modal Dialog */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-zinc-950/40 backdrop-blur-sm transition-opacity" 
            onClick={() => setShowModal(false)}
          />
          
          {/* Modal Container */}
          <div className="relative w-full max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl scale-100 opacity-100 transition-all duration-300">
            <div className="flex items-start justify-between mb-4">
              <h3 className="text-xl font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                👋 안녕하세요, 선생님!
              </h3>
              <button 
                onClick={() => setShowModal(false)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors p-1 rounded-lg"
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-4 text-sm sm:text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
              <p>
                이 버튼은 새로운 교육용 도구를 추가하기 위한 **가짜(Placeholder) 버튼**입니다.
              </p>
              <p>
                코딩이 처음이시라도 괜찮습니다! 프로젝트 폴더에 있는 <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 font-mono text-xs">app/page.tsx</code> 파일을 열어 이 버튼의 클릭 이벤트를 수정하시면, 원하시는 기능(타이머, 랜덤 발표 추첨 등)을 직접 만들어 추가하실 수 있습니다.
              </p>
              <p className="font-semibold text-zinc-800 dark:text-zinc-100">
                💡 팁: 이제 GitHub에 소스코드를 올리고 Vercel과 연동하면, 클릭 한 번으로 나만의 웹사이트가 인터넷 세계에 실시간으로 배포됩니다!
              </p>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowModal(false)}
                className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-all cursor-pointer"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
