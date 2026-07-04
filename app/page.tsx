"use client";

import { useState, useEffect, useRef } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

// GCD helper for fraction simplification
const gcd = (a: number, b: number): number => {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
};

// Fraction simplification helper
const simplifyFraction = (num: number, den: number): [number, number] => {
  if (den === 0) return [num, den];
  const divisor = gcd(num, den);
  let sNum = num / divisor;
  let sDen = den / divisor;
  if (sDen < 0) {
    sNum = -sNum;
    sDen = -sDen;
  }
  return [sNum, sDen];
};

interface Question {
  expression: string;
  answer: string;
  explanation: string;
}

interface Ranking {
  id?: string;
  name: string;
  score: number;
  max_stage: number;
  created_at?: string;
}

type GameState = "LOBBY" | "PLAYING" | "GAMEOVER" | "RANKING";

// Map nodes coordinates (percentage values)
const NODES = {
  start: { x: 8, y: 70, label: "출발 항구" },
  stage1: { x: 26, y: 35, label: "1단계: 덧셈의 바다" },
  stage2: { x: 46, y: 65, label: "2단계: 뺄셈의 소용돌이" },
  stage3: { x: 66, y: 35, label: "3단계: 곱셈의 해협" },
  stage4: { x: 84, y: 65, label: "4단계: 나눗셈의 동굴" },
  treasure: { x: 94, y: 35, label: "보물섬" }
};

export default function Home() {
  // Question pool state
  const [questionPools, setQuestionPools] = useState<{ [key: number]: Question[] }>({});
  
  // Game Play States
  const [gameState, setGameState] = useState<GameState>("LOBBY");
  const [stage, setStage] = useState(1); // 1 = Addition, 2 = Subtraction, 3 = Multiplication, 4 = Division, 5 = Cleared
  const [questionIndex, setQuestionIndex] = useState(0); // 0 to 99
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [lives, setLives] = useState(5);
  const [userInput, setUserInput] = useState("");
  
  // Feedback & history
  const [feedback, setFeedback] = useState<{
    type: "CORRECT" | "INCORRECT" | "SIMPLIFY" | null;
    message: string;
  }>({ type: null, message: "" });
  const [history, setHistory] = useState<{ question: string; answer: string; userAns: string; isCorrect: boolean }[]>([]);
  
  // Rankings
  const [nickname, setNickname] = useState("");
  const [leaderboard, setLeaderboard] = useState<Ranking[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingRank, setIsLoadingRank] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  // Generate 100 unique questions for a specific stage
  const generateStageQuestions = (stageNum: number): Question[] => {
    const questions: Question[] = [];
    const expressions = new Set<string>();
    
    const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
    const randSign = () => (Math.random() > 0.5 ? 1 : -1);
    const fmtSign = (n: number) => (n >= 0 ? `(+${n})` : `(${n})`);
    const fmtDec = (n: number) => (n >= 0 ? `(+${n.toFixed(1)})` : `(${n.toFixed(1)})`);
    const fmtFrac = (num: number, den: number) => `(${num >= 0 ? '+' : ''}${num}/${den})`;

    while (questions.length < 100) {
      let expr = "";
      let ans = "";
      let expl = "";
      
      // Determine question type: 0 = Integers, 1 = Decimals, 2 = Fractions
      const qType = randInt(0, 2);
      
      if (stageNum === 1) {
        // --- 1단계: 정수와 유리수의 덧셈 ---
        if (qType === 0) {
          const a = randInt(2, 15) * randSign();
          const b = randInt(2, 15) * randSign();
          expr = `${fmtSign(a)} + ${fmtSign(b)}`;
          ans = String(a + b);
          expl = `덧셈은 두 수의 부호가 같으면 두 절대값의 합에 공통 부호를 붙이고, 다르면 절대값이 큰 수에서 작은 수를 뺀 후 절대값이 큰 수의 부호를 붙입니다. ${a} + (${b}) = ${ans} 입니다.`;
        } else if (qType === 1) {
          const a = (randInt(5, 25) / 10) * randSign();
          const b = (randInt(5, 25) / 10) * randSign();
          expr = `${fmtDec(a)} + ${fmtDec(b)}`;
          const res = Math.round((a + b) * 10) / 10;
          ans = String(res);
          expl = `소수의 덧셈은 소수점 자릿수를 맞춘 뒤 같은 부호면 더하고 다른 부호면 빼며, 절대값이 큰 쪽의 부호를 취합니다. ${a.toFixed(1)} + (${b.toFixed(1)}) = ${res} 입니다.`;
        } else {
          const dens = [2, 3, 4, 5, 6, 8];
          const d1 = dens[randInt(0, dens.length - 1)];
          const d2 = Math.random() > 0.4 ? d1 : dens[randInt(0, dens.length - 1)];
          const n1 = randInt(1, d1 * 2) * randSign();
          const n2 = randInt(1, d2 * 2) * randSign();
          
          expr = `${fmtFrac(n1, d1)} + ${fmtFrac(n2, d2)}`;
          const num = n1 * d2 + n2 * d1;
          const den = d1 * d2;
          const [sNum, sDen] = simplifyFraction(num, den);
          ans = sDen === 1 ? String(sNum) : `${sNum}/${sDen}`;
          expl = `분모가 다른 분수는 통분하여 계산합니다. (${n1}/${d1} + ${n2}/${d2} = ${n1 * d2}/${den} + ${n2 * d1}/${den} = ${num}/${den}) 계산 후 약분하면 ${ans}가 됩니다.`;
        }
      } else if (stageNum === 2) {
        // --- 2단계: 정수와 유리수의 뺄셈 ---
        if (qType === 0) {
          const a = randInt(2, 15) * randSign();
          const b = randInt(2, 15) * randSign();
          expr = `${fmtSign(a)} - ${fmtSign(b)}`;
          ans = String(a - b);
          expl = `뺄셈은 빼는 수의 부호를 바꾸어 덧셈으로 계산합니다. 즉, a - b = a + (-b) 입니다. 따라서 ${a} - (${b}) = ${a} + (${-b}) = ${ans} 입니다.`;
        } else if (qType === 1) {
          const a = (randInt(5, 25) / 10) * randSign();
          const b = (randInt(5, 25) / 10) * randSign();
          expr = `${fmtDec(a)} - ${fmtDec(b)}`;
          const res = Math.round((a - b) * 10) / 10;
          ans = String(res);
          expl = `소수의 뺄셈은 빼는 소수의 부호를 바꾼 뒤 덧셈을 해줍니다. ${a.toFixed(1)} - (${b.toFixed(1)}) = ${res} 입니다.`;
        } else {
          const dens = [2, 3, 4, 5, 6, 8];
          const d1 = dens[randInt(0, dens.length - 1)];
          const d2 = Math.random() > 0.4 ? d1 : dens[randInt(0, dens.length - 1)];
          const n1 = randInt(1, d1 * 2) * randSign();
          const n2 = randInt(1, d2 * 2) * randSign();
          
          expr = `${fmtFrac(n1, d1)} - ${fmtFrac(n2, d2)}`;
          const num = n1 * d2 - n2 * d1;
          const den = d1 * d2;
          const [sNum, sDen] = simplifyFraction(num, den);
          ans = sDen === 1 ? String(sNum) : `${sNum}/${sDen}`;
          expl = `분수의 뺄셈은 통분한 뒤 뺄셈을 덧셈으로 바꾸어 연산합니다. (${n1}/${d1} - ${n2}/${d2} = ${n1 * d2}/${den} - ${n2 * d1}/${den} = ${num}/${den}) 계산 후 약분하면 ${ans}가 됩니다.`;
        }
      } else if (stageNum === 3) {
        // --- 3단계: 정수와 유리수의 곱셈 ---
        if (qType === 0) {
          const a = randInt(2, 9) * randSign();
          const b = randInt(2, 9) * randSign();
          expr = `${fmtSign(a)} × ${fmtSign(b)}`;
          ans = String(a * b);
          expl = `두 수의 곱셈은 두 절대값의 곱에, 부호가 같으면 (+), 다르면 (-) 부호를 붙여 결정합니다. 결과는 ${ans} 입니다.`;
        } else if (qType === 1) {
          const a = (randInt(2, 12) / 10) * randSign();
          const b = (randInt(2, 9) / 10) * randSign();
          expr = `${fmtDec(a)} × ${fmtDec(b)}`;
          const res = Math.round((a * b) * 100) / 100;
          ans = String(res);
          expl = `소수 곱셈은 먼저 자연수의 곱을 구하고 두 소수의 자릿수 합만큼 소수점을 앞으로 당깁니다. 결과는 ${res} 입니다.`;
        } else {
          const dens = [2, 3, 4, 5, 6];
          const d1 = dens[randInt(0, dens.length - 1)];
          const d2 = dens[randInt(0, dens.length - 1)];
          const n1 = randInt(1, d1 * 1.5) * randSign();
          const n2 = randInt(1, d2 * 1.5) * randSign();
          
          expr = `${fmtFrac(n1, d1)} × ${fmtFrac(n2, d2)}`;
          const num = n1 * n2;
          const den = d1 * d2;
          const [sNum, sDen] = simplifyFraction(num, den);
          ans = sDen === 1 ? String(sNum) : `${sNum}/${sDen}`;
          expl = `분수의 곱셈은 분모는 분모끼리, 분자는 분자끼리 곱합니다. 기약분수로 나타내면 ${ans}가 됩니다.`;
        }
      } else {
        // --- 4단계: 정수와 유리수의 나눗셈 ---
        if (qType === 0) {
          const divisor = randInt(2, 9) * randSign();
          const quotient = randInt(2, 10) * randSign();
          const dividend = divisor * quotient;
          expr = `${fmtSign(dividend)} ÷ ${fmtSign(divisor)}`;
          ans = String(quotient);
          expl = `나눗셈은 역수의 곱셈으로 변환되거나 절대값의 나눗셈을 부호 판정 후 구합니다. ${dividend} ÷ (${divisor}) = ${quotient} 입니다.`;
        } else if (qType === 1) {
          const quotient = randInt(1, 5) * randSign();
          const divisor = (randInt(2, 8) / 10) * randSign();
          const dividend = Math.round((divisor * quotient) * 10) / 10;
          expr = `${fmtDec(dividend)} ÷ ${fmtDec(divisor)}`;
          ans = String(quotient);
          expl = `나누는 수의 소수점을 옮겨 자연수의 나눗셈으로 해결합니다. 결과는 ${quotient} 입니다.`;
        } else {
          const dens = [2, 3, 4, 5, 6];
          const d1 = dens[randInt(0, dens.length - 1)];
          const d2 = dens[randInt(0, dens.length - 1)];
          const n1 = randInt(1, d1 * 1.5) * randSign();
          const n2 = randInt(1, d2 * 1.5) * randSign();
          
          expr = `${fmtFrac(n1, d1)} ÷ ${fmtFrac(n2, d2)}`;
          const num = n1 * d2;
          const den = d1 * n2;
          const [sNum, sDen] = simplifyFraction(num, den);
          ans = sDen === 1 ? String(sNum) : `${sNum}/${sDen}`;
          expl = `분수의 나눗셈은 나누는 분수의 역수를 취해 곱합니다. 기약분수로 고치면 ${ans}가 됩니다.`;
        }
      }

      if (!expressions.has(expr)) {
        expressions.add(expr);
        questions.push({ expression: expr, answer: ans, explanation: expl });
      }
    }
    return questions;
  };

  // Generate and set question pools on load
  const loadNewQuestionPools = () => {
    const pools = {
      1: generateStageQuestions(1),
      2: generateStageQuestions(2),
      3: generateStageQuestions(3),
      4: generateStageQuestions(4),
    };
    setQuestionPools(pools);
    return pools;
  };

  useEffect(() => {
    loadNewQuestionPools();
    loadLeaderboard();
  }, []);

  // Start the adventure game
  const handleStartAdventure = () => {
    const freshPools = loadNewQuestionPools();
    setStage(1);
    setQuestionIndex(0);
    setScore(0);
    setLives(5);
    setFeedback({ type: null, message: "" });
    setHistory([]);
    setUserInput("");
    setGameState("PLAYING");
    setTimeout(() => inputRef.current?.focus(), 150);
  };

  // Calculate current ship coordinates along the map
  const getShipCoordinates = (): { x: number; y: number } => {
    let startNode = NODES.start;
    let endNode = NODES.stage1;
    
    if (stage === 1) {
      startNode = NODES.start;
      endNode = NODES.stage1;
    } else if (stage === 2) {
      startNode = NODES.stage1;
      endNode = NODES.stage2;
    } else if (stage === 3) {
      startNode = NODES.stage2;
      endNode = NODES.stage3;
    } else if (stage === 4) {
      startNode = NODES.stage3;
      endNode = NODES.stage4;
    } else {
      // Stage 5 represents cleared
      return NODES.treasure;
    }

    const ratio = questionIndex / 100;
    const x = startNode.x + (endNode.x - startNode.x) * ratio;
    const y = startNode.y + (endNode.y - startNode.y) * ratio;
    return { x, y };
  };

  const shipPos = getShipCoordinates();

  // Answer validation
  const verifyAnswer = (input: string, q: Question): { isCorrect: boolean; needsSimplification: boolean } => {
    const cleanInput = input.replace(/\s+/g, "");
    const cleanCorrect = q.answer.replace(/\s+/g, "");
    
    if (cleanInput === cleanCorrect) {
      return { isCorrect: true, needsSimplification: false };
    }
    
    // Check for equivalent unsimplified fractions
    const parseValue = (str: string): number | null => {
      if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length === 2) {
          const num = parseFloat(parts[0]);
          const den = parseFloat(parts[1]);
          if (!isNaN(num) && !isNaN(den) && den !== 0) {
            return num / den;
          }
        }
        return null;
      }
      const val = parseFloat(str);
      return isNaN(val) ? null : val;
    };
    
    const userVal = parseValue(cleanInput);
    const correctVal = parseValue(cleanCorrect);
    
    if (userVal !== null && correctVal !== null && Math.abs(userVal - correctVal) < 1e-9) {
      return { isCorrect: false, needsSimplification: true };
    }
    
    return { isCorrect: false, needsSimplification: false };
  };

  // Submit Answer handler
  const handleSubmit = () => {
    if (gameState !== "PLAYING" || feedback.type !== null) return;
    
    const currentPool = questionPools[stage];
    if (!currentPool) return;
    const currentQ = currentPool[questionIndex];
    if (!currentQ) return;

    if (!userInput.trim()) {
      setFeedback({ type: "SIMPLIFY", message: "답안을 입력해주세요! ⛵" });
      setTimeout(() => setFeedback({ type: null, message: "" }), 1500);
      return;
    }

    const { isCorrect, needsSimplification } = verifyAnswer(userInput, currentQ);

    if (needsSimplification) {
      setFeedback({
        type: "SIMPLIFY",
        message: "크기는 맞지만 더 간단한 기약분수로 적어야 보물이 열립니다! (예: 2/4 대신 1/2)"
      });
      setTimeout(() => setFeedback({ type: null, message: "" }), 3000);
      return;
    }

    if (isCorrect) {
      const pointsEarned = stage * 10;
      const newScore = score + pointsEarned;
      setScore(newScore);
      if (newScore > highScore) {
        setHighScore(newScore);
      }

      setFeedback({
        type: "CORRECT",
        message: `정답입니다! 해적선이 전진합니다! ⛵ +${pointsEarned}점`
      });

      setHistory(prev => [
        { question: currentQ.expression, answer: currentQ.answer, userAns: userInput, isCorrect: true },
        ...prev
      ]);

      setTimeout(() => {
        setFeedback({ type: null, message: "" });
        setUserInput("");
        
        if (questionIndex < 99) {
          setQuestionIndex(prev => prev + 1);
        } else {
          // Stage cleared!
          const nextStage = stage + 1;
          if (nextStage > 4) {
            // Game cleared completely!
            const finalBonus = 1000;
            const finalScore = newScore + finalBonus;
            setScore(finalScore);
            if (finalScore > highScore) {
              setHighScore(finalScore);
            }
            setStage(5);
            setGameState("GAMEOVER");
          } else {
            // Go to next stage
            setStage(nextStage);
            setQuestionIndex(0);
            alert(`🎉 ${stage}단계를 클리어했습니다! 해적선이 다음 바다로 항해합니다!`);
          }
        }
        setTimeout(() => inputRef.current?.focus(), 50);
      }, 1200);

    } else {
      const nextLives = lives - 1;
      setLives(nextLives);

      setFeedback({
        type: "INCORRECT",
        message: `틀렸습니다! 정답은 [ ${currentQ.answer} ] 입니다. 해적선이 출발지로 되돌아갑니다! 🌀`
      });

      setHistory(prev => [
        { question: currentQ.expression, answer: currentQ.answer, userAns: userInput, isCorrect: false },
        ...prev
      ]);

      setTimeout(() => {
        if (nextLives <= 0) {
          setGameState("GAMEOVER");
        } else {
          // Restart game from stage 1, question 1
          setStage(1);
          setQuestionIndex(0);
          setScore(0);
          setUserInput("");
          setFeedback({ type: null, message: "" });
          setTimeout(() => inputRef.current?.focus(), 50);
        }
      }, 3500);
    }
  };

  // Keyboard keypad press helper
  const handleKeypadPress = (key: string) => {
    if (gameState !== "PLAYING" || feedback.type !== null) return;
    
    if (key === "C") {
      setUserInput("");
    } else if (key === "⌫") {
      setUserInput(prev => prev.slice(0, -1));
    } else {
      setUserInput(prev => {
        if (key === "." && prev.includes(".")) return prev;
        if (key === "/" && prev.includes("/")) return prev;
        if (key === "-") {
          if (prev === "") return "-";
          if (prev.endsWith("/")) return prev + "-";
          return prev;
        }
        return prev + key;
      });
    }
    inputRef.current?.focus();
  };

  // Fetch Rankings
  const loadLeaderboard = async () => {
    setIsLoadingRank(true);
    try {
      const { data, error } = await supabase
        .from("math_game_rankings")
        .select("*")
        .order("score", { ascending: false })
        .limit(10);
      
      if (error) throw error;
      setLeaderboard(data || []);
    } catch (err) {
      console.error("Leaderboard fetch error, fallback to local:", err);
      const local = localStorage.getItem("math_game_rankings");
      if (local) {
        setLeaderboard(JSON.parse(local).sort((a: any, b: any) => b.score - a.score).slice(0, 10));
      }
    } finally {
      setIsLoadingRank(false);
    }
  };

  // Register Rank
  const handleRegisterRanking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) return;

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from("math_game_rankings")
        .insert([{ 
          name: nickname.trim(), 
          score: highScore, 
          max_stage: stage > 4 ? 4 : stage
        }]);

      if (error) throw error;

      const local = localStorage.getItem("math_game_rankings");
      const localData = local ? JSON.parse(local) : [];
      localData.push({ 
        name: nickname.trim(), 
        score: highScore, 
        max_stage: stage > 4 ? 4 : stage,
        created_at: new Date().toISOString() 
      });
      localStorage.setItem("math_game_rankings", JSON.stringify(localData));

      setNickname("");
      await loadLeaderboard();
      setGameState("RANKING");
    } catch (err) {
      console.error("Leaderboard submit error, saving locally:", err);
      const local = localStorage.getItem("math_game_rankings");
      const localData = local ? JSON.parse(local) : [];
      localData.push({ 
        name: nickname.trim(), 
        score: highScore, 
        max_stage: stage > 4 ? 4 : stage,
        created_at: new Date().toISOString() 
      });
      localStorage.setItem("math_game_rankings", JSON.stringify(localData));

      setNickname("");
      await loadLeaderboard();
      setGameState("RANKING");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== "PLAYING") return;
      if (e.key === "Enter") {
        handleSubmit();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [userInput, gameState, feedback.type, stage, questionIndex]);

  // Stage details getter
  const getStageTitle = (num: number) => {
    switch (num) {
      case 1: return "1단계: 덧셈의 바다 (정수와 유리수의 덧셈)";
      case 2: return "2단계: 뺄셈의 소용돌이 (정수와 유리수의 뺄셈)";
      case 3: return "3단계: 곱셈의 해협 (정수와 유리수의 곱셈)";
      case 4: return "4단계: 나눗셈의 동굴 (정수와 유리수의 나눗셈)";
      default: return "보물섬";
    }
  };

  const getStageShortName = (num: number) => {
    switch (num) {
      case 1: return "덧셈의 바다";
      case 2: return "뺄셈의 소용돌이";
      case 3: return "곱셈의 해협";
      case 4: return "나눗셈의 동굴";
      default: return "보물섬";
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-8rem)] w-full flex flex-col items-center justify-center px-4 py-8 overflow-hidden bg-zinc-950 text-zinc-100 select-none">
      
      {/* Background elements */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-cyan-700/10 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-80 h-80 bg-blue-700/10 rounded-full blur-3xl pointer-events-none animate-pulse duration-5000" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-700/5 rounded-full blur-3xl pointer-events-none" />

      {/* LOBBY STATE */}
      {gameState === "LOBBY" && (
        <div className="relative z-10 w-full max-w-3xl bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center">
          
          {/* Missing Env Warning */}
          {!isSupabaseConfigured && (
            <div className="w-full text-center text-xs text-amber-500/80 bg-amber-950/20 border border-amber-500/10 py-1.5 px-4 rounded-xl mb-4">
              ⚠️ Supabase 환경 변수가 연결되지 않아 로컬 모드(브라우저 저장)로 작동합니다. Vercel 환경 변수를 설정하면 실시간 랭킹이 연결됩니다.
            </div>
          )}

          <span className="px-3.5 py-1 rounded-full text-xs font-semibold bg-cyan-900/40 text-cyan-300 border border-cyan-500/20 mb-4 tracking-wide">
            ⚓ 수학 모험 게임
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-center text-white mb-6">
            사칙연산 해적선
            <span className="block mt-1 bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400 bg-clip-text text-transparent text-2xl sm:text-4xl">
              보물찾기 지도
            </span>
          </h1>

          {/* Treasure Map Visualization - Lobby version */}
          <div className="w-full relative h-56 bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden p-4 mb-6 shadow-inner">
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#0891b2_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
            
            {/* Compass Rose Decoration */}
            <div className="absolute right-4 top-4 text-3xl opacity-30 select-none">🧭</div>
            <div className="absolute left-4 bottom-4 text-xs font-mono text-zinc-600 select-none">MAP OF ARITHMETIC SEA</div>

            {/* Connecting Dotted Path */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path
                d="M 8,70 L 26,35 L 46,65 L 66,35 L 84,65 L 94,35"
                fill="none"
                stroke="rgba(6, 182, 212, 0.4)"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
            </svg>

            {/* Map Islands / Nodes */}
            <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center group cursor-help" style={{ left: "8%", top: "70%" }}>
              <span className="text-xl block animate-bounce">⚓</span>
              <span className="text-[10px] font-bold text-zinc-500 bg-zinc-900/80 px-1 py-0.5 rounded border border-zinc-800">출발 항구</span>
            </div>
            <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center group cursor-help" style={{ left: "26%", top: "35%" }}>
              <span className="text-2xl block hover:scale-120 transition-transform">🏝️</span>
              <span className="text-[10px] font-bold text-cyan-400 bg-zinc-900/80 px-1 py-0.5 rounded border border-zinc-800">1단계 덧셈</span>
            </div>
            <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center group cursor-help" style={{ left: "46%", top: "65%" }}>
              <span className="text-2xl block hover:scale-120 transition-transform">🌀</span>
              <span className="text-[10px] font-bold text-blue-400 bg-zinc-900/80 px-1 py-0.5 rounded border border-zinc-800">2단계 뺄셈</span>
            </div>
            <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center group cursor-help" style={{ left: "66%", top: "35%" }}>
              <span className="text-2xl block hover:scale-120 transition-transform">🌋</span>
              <span className="text-[10px] font-bold text-indigo-400 bg-zinc-900/80 px-1 py-0.5 rounded border border-zinc-800">3단계 곱셈</span>
            </div>
            <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center group cursor-help" style={{ left: "84%", top: "65%" }}>
              <span className="text-2xl block hover:scale-120 transition-transform">🕳️</span>
              <span className="text-[10px] font-bold text-pink-400 bg-zinc-900/80 px-1 py-0.5 rounded border border-zinc-800">4단계 나눗셈</span>
            </div>
            <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center group cursor-help" style={{ left: "94%", top: "35%" }}>
              <span className="text-2xl block animate-pulse">🎁</span>
              <span className="text-[10px] font-bold text-amber-400 bg-zinc-900/80 px-1 py-0.5 rounded border border-zinc-800">보물섬</span>
            </div>

            {/* Ship sitting at Starting Port */}
            <div className="absolute -translate-x-1/2 -translate-y-1/2 text-3xl pointer-events-none drop-shadow-[0_0_10px_rgba(6,182,212,0.8)] animate-pulse" style={{ left: "8%", top: "60%" }}>
              ⛵
            </div>
          </div>

          <p className="max-w-md text-center text-zinc-400 text-sm mb-6 leading-relaxed">
            해적선을 이끌고 보물섬까지 항해를 떠나보세요!
            각 단계마다 **100문제**가 준비되어 있습니다. 
            단 한 번의 입력 실수로 **해적선은 난파되어 처음 항구로 귀환**하고 맙니다!
          </p>

          {/* Rules info */}
          <div className="w-full p-4 bg-zinc-950/60 border border-zinc-800 rounded-2xl text-xs text-zinc-500 space-y-2 mb-6">
            <p className="flex items-center gap-1.5"><strong className="text-cyan-400">🌊 4개의 항로:</strong> 덧셈의 바다 ➡️ 뺄셈의 소용돌이 ➡️ 곱셈의 해협 ➡️ 나눗셈의 동굴</p>
            <p className="flex items-center gap-1.5"><strong className="text-cyan-400">❤️ 하드코어 모험:</strong> 5개의 목숨. 틀리면 1개 감소하고, 1단계의 1번(처음) 위치로 배와 점수가 리셋됩니다.</p>
            <p className="flex items-center gap-1.5"><strong className="text-cyan-400">🧮 기약분수 약분:</strong> 분수 연산결과는 `1/2` 같은 형태의 최간 기약분수여야 보물이 인정됩니다.</p>
          </div>

          <div className="flex gap-4 w-full justify-center">
            <button
              onClick={handleStartAdventure}
              className="px-10 py-4 font-bold text-white bg-cyan-600 hover:bg-cyan-500 rounded-2xl shadow-xl hover:shadow-cyan-500/20 active:scale-95 transition-all duration-300 cursor-pointer"
            >
              모험 시작하기 ⛵
            </button>
            <button
              onClick={() => {
                loadLeaderboard();
                setGameState("RANKING");
              }}
              className="px-8 py-4 font-bold text-zinc-300 bg-zinc-850 hover:bg-zinc-800 border border-zinc-800 rounded-2xl transition-all cursor-pointer"
            >
              순위표 보기 🏆
            </button>
          </div>
        </div>
      )}

      {/* PLAYING STATE */}
      {gameState === "PLAYING" && (
        <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Main Board */}
          <div className="lg:col-span-2 bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 shadow-2xl flex flex-col justify-between">
            
            {/* Treasure Map - Mini Live Version */}
            <div className="relative w-full h-36 bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden p-2 mb-6">
              <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#0891b2_1px,transparent_1px)] [background-size:12px_12px]" />
              
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                <path
                  d="M 8,70 L 26,35 L 46,65 L 66,35 L 84,65 L 94,35"
                  fill="none"
                  stroke="rgba(6, 182, 212, 0.4)"
                  strokeWidth="1.2"
                  strokeDasharray="2 2"
                />
              </svg>

              {/* Node landmarks */}
              <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: "8%", top: "70%" }}>
                <span className="text-xs">⚓</span>
              </div>
              <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: "26%", top: "35%" }}>
                <span className="text-sm block">🏝️</span>
                <span className={`text-[7px] font-bold ${stage === 1 ? "text-cyan-400" : "text-zinc-600"}`}>1단계</span>
              </div>
              <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: "46%", top: "65%" }}>
                <span className="text-sm block">🌀</span>
                <span className={`text-[7px] font-bold ${stage === 2 ? "text-blue-400" : "text-zinc-600"}`}>2단계</span>
              </div>
              <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: "66%", top: "35%" }}>
                <span className="text-sm block"> Volcano🌋</span>
                <span className={`text-[7px] font-bold ${stage === 3 ? "text-indigo-400" : "text-zinc-600"}`}>3단계</span>
              </div>
              <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: "84%", top: "65%" }}>
                <span className="text-sm block">🕳️</span>
                <span className={`text-[7px] font-bold ${stage === 4 ? "text-pink-400" : "text-zinc-600"}`}>4단계</span>
              </div>
              <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: "94%", top: "35%" }}>
                <span className="text-sm block">🎁</span>
              </div>

              {/* SAILING PIRATE SHIP */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2 text-2xl transition-all duration-1000 ease-in-out drop-shadow-[0_0_8px_rgba(6,182,212,0.9)]"
                style={{ left: `${shipPos.x}%`, top: `${shipPos.y}%` }}
              >
                ⛵
              </div>
            </div>

            {/* Game Stat bar */}
            <div className="flex items-center justify-between border-b border-zinc-800/50 pb-4 mb-4 text-xs sm:text-sm">
              <div className="flex flex-col">
                <span className="text-[10px] text-cyan-400 font-bold tracking-wider uppercase">현재 위치</span>
                <span className="text-base font-bold text-white truncate max-w-[150px] sm:max-w-none">
                  {getStageShortName(stage)} ({questionIndex + 1}/100)
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="text-[10px] text-zinc-500 font-bold tracking-wider mb-0.5">HEARTS</span>
                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <span key={i} className="text-base transition-all duration-300">
                      {i < lives ? "❤️" : "🖤"}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-[10px] text-indigo-400 font-bold tracking-wider font-mono">GOLD SCORE</span>
                <span className="text-base font-extrabold text-white font-mono">{score}점</span>
              </div>
            </div>

            {/* Current Stage description banner */}
            <div className="text-center text-xs font-semibold text-cyan-400/90 bg-cyan-950/20 border border-cyan-500/10 py-2 px-4 rounded-xl mb-4">
              ⚔️ {getStageTitle(stage)}
            </div>

            {/* Question Box */}
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-6 sm:p-10 mb-4 flex flex-col items-center justify-center min-h-[130px] text-center shadow-inner relative">
              <span className="absolute top-2 left-3 text-[10px] font-bold text-zinc-600">계산식</span>
              <div>
                <span className="font-serif tracking-wide text-3xl sm:text-4xl font-extrabold text-white">
                  {questionPools[stage]?.[questionIndex]?.expression}
                </span>
              </div>
            </div>

            {/* Dynamic visual alerts */}
            {feedback.type && (
              <div className={`p-4 rounded-2xl mb-4 text-xs sm:text-sm font-bold text-center border animate-pulse ${
                feedback.type === "CORRECT" 
                  ? "bg-emerald-950/40 text-emerald-400 border-emerald-500/20" 
                  : feedback.type === "INCORRECT" 
                  ? "bg-red-950/40 text-red-400 border-red-500/20"
                  : "bg-amber-950/40 text-amber-400 border-amber-500/20"
              }`}>
                {feedback.message}
                {feedback.type === "INCORRECT" && (
                  <p className="mt-2 text-xs text-zinc-400 font-normal leading-relaxed text-left max-w-md mx-auto p-2 bg-zinc-950/50 rounded-lg">
                    💡 해설: {questionPools[stage]?.[questionIndex]?.explanation}
                  </p>
                )}
              </div>
            )}

            {/* Answer Input */}
            <div className="flex gap-2.5 mb-4">
              <input
                ref={inputRef}
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                disabled={feedback.type !== null}
                placeholder="정답 입력 (예: -2 또는 3/4)"
                className="flex-1 px-4 py-3 bg-zinc-950 border border-zinc-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 disabled:opacity-50 rounded-xl text-base font-mono text-center tracking-wide focus:outline-none transition-all placeholder:text-zinc-700"
              />
              <button
                onClick={handleSubmit}
                disabled={feedback.type !== null}
                className="px-6 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 font-bold rounded-xl shadow-lg active:scale-95 transition-all text-white cursor-pointer text-sm"
              >
                제출
              </button>
            </div>

            {/* Keyboard Grid */}
            <div className="grid grid-cols-5 gap-1.5">
              {["1", "2", "3", "⌫", "C"].map((key) => (
                <button
                  key={key}
                  onClick={() => handleKeypadPress(key)}
                  disabled={feedback.type !== null}
                  className={`py-2.5 text-sm font-bold rounded-lg active:scale-95 transition-all cursor-pointer ${
                    key === "⌫" 
                      ? "bg-red-950/20 hover:bg-red-950/30 text-red-400 border border-red-500/10" 
                      : key === "C"
                      ? "bg-zinc-800 hover:bg-zinc-700 text-zinc-400"
                      : "bg-zinc-850 hover:bg-zinc-800 text-white"
                  }`}
                >
                  {key}
                </button>
              ))}
              {["4", "5", "6", "-", "/"].map((key) => (
                <button
                  key={key}
                  onClick={() => handleKeypadPress(key)}
                  disabled={feedback.type !== null}
                  className={`py-2.5 text-sm font-bold rounded-lg active:scale-95 transition-all cursor-pointer ${
                    key === "-" || key === "/"
                      ? "bg-cyan-950/40 hover:bg-cyan-950/60 text-cyan-400 border border-cyan-500/15"
                      : "bg-zinc-850 hover:bg-zinc-800 text-white"
                  }`}
                >
                  {key}
                </button>
              ))}
              {["7", "8", "9", "0", "."].map((key) => (
                <button
                  key={key}
                  onClick={() => handleKeypadPress(key)}
                  disabled={feedback.type !== null}
                  className="py-2.5 text-sm font-bold rounded-lg bg-zinc-850 hover:bg-zinc-800 text-white active:scale-95 transition-all cursor-pointer"
                >
                  {key}
                </button>
              ))}
            </div>

            <div className="mt-3 text-center">
              <p className="text-[10px] text-zinc-600">
                키보드 자판을 활용하거나 위의 터치패드를 눌러 입력할 수 있습니다.
              </p>
            </div>

          </div>

          {/* Right Sidebar: Timeline logs */}
          <div className="bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-5 shadow-2xl flex flex-col h-[350px] lg:h-auto overflow-hidden">
            <h3 className="text-xs font-bold text-zinc-300 mb-3 flex items-center gap-1.5 border-b border-zinc-800/50 pb-2">
              🧭 모험 채점 일지
            </h3>
            
            {history.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center text-zinc-600 text-xs">
                <span>일지가 비어 있습니다.</span>
                <span className="mt-1">바다를 항해하며 푼 기록이 쌓입니다.</span>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin scrollbar-thumb-zinc-800">
                {history.map((item, idx) => (
                  <div 
                    key={idx} 
                    className={`p-2.5 rounded-lg text-[11px] flex justify-between items-center border ${
                      item.isCorrect 
                        ? "bg-emerald-950/20 text-emerald-400 border-emerald-500/10" 
                        : "bg-red-950/20 text-red-400 border-red-500/10"
                    }`}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-semibold text-zinc-300">식: {item.question}</span>
                      <span className="text-[9px] text-zinc-500">
                        작성한 답: <strong className="font-mono text-zinc-400">{item.userAns}</strong>
                      </span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="font-bold">{item.isCorrect ? "✅ 정답" : "❌ 난파"}</span>
                      <span className="text-[9px] text-zinc-500">정답: {item.answer}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      )}

      {/* GAMEOVER STATE */}
      {gameState === "GAMEOVER" && (
        <div className="relative z-10 w-full max-w-md bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center">
          
          {stage > 4 ? (
            <>
              <span className="text-5xl mb-4 animate-bounce">👑</span>
              <h2 className="text-3xl font-black text-amber-400 mb-2">모험 성공!</h2>
              <p className="text-zinc-400 text-sm mb-6 leading-relaxed">
                축하합니다! 4개의 바다를 극복하고 해적선이 마침내 보물섬에 당도해 대량의 황금을 획득했습니다!
              </p>
            </>
          ) : (
            <>
              <span className="text-5xl mb-4">🌀</span>
              <h2 className="text-3xl font-black text-red-500 mb-2">배가 난파되었습니다</h2>
              <p className="text-zinc-400 text-sm mb-6 leading-relaxed">
                모든 목숨을 소진하셨습니다. 정수와 유리수의 바다는 험난하군요. 다음 항해에서는 보물섬에 닿을 수 있을 겁니다!
              </p>
            </>
          )}

          <div className="w-full bg-zinc-950/70 border border-zinc-800 rounded-2xl p-5 mb-6 text-left space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-zinc-400">모험 획득 골드(점수)</span>
              <span className="text-xl font-bold text-white font-mono">{score} 점</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-zinc-400">도달한 최종 해역</span>
              <span className="text-lg font-bold text-white">
                {stage > 4 ? "🏆 보물섬 완주" : `${getStageShortName(stage)} (${questionIndex}번)`}
              </span>
            </div>
          </div>

          {/* Ranking submission form */}
          <form onSubmit={handleRegisterRanking} className="w-full border-t border-zinc-800/50 pt-6">
            <h3 className="text-sm font-bold text-zinc-300 mb-3 text-left">
              🏆 모험 명예의 전당 등록
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={10}
                required
                placeholder="선장 닉네임 입력 (10자)"
                className="flex-1 px-4 py-3 bg-zinc-950 border border-zinc-800 text-sm rounded-xl focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSubmitting || !nickname.trim()}
                className="px-6 py-3 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-sm font-bold rounded-xl transition-all text-white cursor-pointer"
              >
                {isSubmitting ? "등록 중..." : "등록"}
              </button>
            </div>
          </form>

          <div className="flex gap-3 w-full mt-6">
            <button
              onClick={handleStartAdventure}
              className="flex-1 py-3 bg-cyan-600 hover:bg-cyan-500 text-sm font-bold rounded-xl transition-all text-white cursor-pointer"
            >
              새 항해 출발하기 ⛵
            </button>
            <button
              onClick={() => {
                loadLeaderboard();
                setGameState("LOBBY");
              }}
              className="px-5 py-3 bg-zinc-800 hover:bg-zinc-700 text-sm font-bold rounded-xl text-zinc-300 transition-all cursor-pointer"
            >
              로비로
            </button>
          </div>
        </div>
      )}

      {/* RANKING STATE */}
      {gameState === "RANKING" && (
        <div className="relative z-10 w-full max-w-2xl bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 sm:p-10 shadow-2xl flex flex-col items-center">
          
          <h2 className="text-3xl font-black text-white mb-2 tracking-tight flex items-center gap-2">
            🏆 모험 명예의 전당 (Top 10)
          </h2>
          <p className="text-zinc-500 text-xs sm:text-sm mb-6 text-center">
            정수와 유리수의 바다를 정복한 역대 최고 선장들의 기록입니다!
          </p>

          <div className="w-full bg-zinc-950/70 border border-zinc-800 rounded-2xl overflow-hidden mb-6">
            {isLoadingRank ? (
              <div className="py-20 flex flex-col items-center justify-center text-zinc-500 text-sm gap-2">
                <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
                <span>기록 불러오는 중...</span>
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="py-20 text-center text-zinc-600 text-sm">
                등록된 선장들의 기록이 없습니다. 첫 깃발을 꽂아보세요!
              </div>
            ) : (
              <div className="divide-y divide-zinc-900">
                {leaderboard.map((item, idx) => {
                  const isTop3 = idx < 3;
                  const trophy = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : "";
                  return (
                    <div 
                      key={item.id || idx} 
                      className={`px-6 py-4 flex items-center justify-between text-sm transition-colors ${
                        idx === 0 
                          ? "bg-amber-500/5" 
                          : idx === 1 
                          ? "bg-slate-400/5" 
                          : idx === 2 
                          ? "bg-amber-700/5" 
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-6 text-center font-bold font-mono ${
                          isTop3 ? "text-lg text-amber-400" : "text-zinc-500"
                        }`}>
                          {isTop3 ? trophy : idx + 1}
                        </span>
                        <span className={`font-semibold ${isTop3 ? "text-white" : "text-zinc-300"}`}>
                          {item.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-5 font-mono">
                        <span className="text-xs text-zinc-500">최대 {item.max_stage}단계 도달</span>
                        <span className="font-extrabold text-cyan-400">{item.score}점</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex gap-4 w-full justify-center">
            <button
              onClick={handleStartAdventure}
              className="flex-1 sm:flex-initial px-8 py-3.5 bg-cyan-600 hover:bg-cyan-500 font-bold rounded-xl text-sm transition-all text-white cursor-pointer"
            >
              새로운 모험 출발 ⛵
            </button>
            <button
              onClick={() => setGameState("LOBBY")}
              className="px-6 py-3.5 bg-zinc-800 hover:bg-zinc-700 font-bold rounded-xl text-sm text-zinc-300 transition-all cursor-pointer"
            >
              처음 화면으로 🏠
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
