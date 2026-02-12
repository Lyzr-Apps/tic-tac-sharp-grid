'use client'

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Loader2 } from 'lucide-react'

const AGENT_ID = '698db733f5a7bcee1650d96f'

const THEME_VARS = {
  '--background': '160 30% 5%',
  '--foreground': '160 10% 95%',
  '--card': '160 25% 8%',
  '--card-foreground': '160 10% 95%',
  '--popover': '160 25% 8%',
  '--popover-foreground': '160 10% 95%',
  '--primary': '160 84% 39%',
  '--primary-foreground': '160 10% 5%',
  '--secondary': '160 20% 15%',
  '--secondary-foreground': '160 10% 95%',
  '--muted': '160 20% 15%',
  '--muted-foreground': '160 10% 60%',
  '--accent': '160 60% 25%',
  '--accent-foreground': '160 10% 95%',
  '--destructive': '0 84% 60%',
  '--destructive-foreground': '160 10% 95%',
  '--border': '160 30% 20%',
  '--input': '160 30% 20%',
  '--ring': '160 84% 39%',
  '--radius': '0.5rem'
} as React.CSSProperties

type CellValue = 'X' | 'O' | null
type Board = CellValue[]
type Difficulty = 'BEGINNER' | 'MEDIUM' | 'UNBEATABLE'
type GameStatus = 'ongoing' | 'ai_wins' | 'player_wins' | 'draw' | null

interface GameStats {
  playerWins: number
  aiWins: number
  draws: number
  currentStreak: number
  streakType: 'player' | 'ai' | null
}

interface AIResponse {
  move: number
  commentary: string
  gameStatus: string
}

function checkWinner(board: Board): { winner: 'X' | 'O' | 'draw' | null; line: number[] | null } {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
    [0, 4, 8], [2, 4, 6] // diagonals
  ]

  for (const line of lines) {
    const [a, b, c] = line
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a] as 'X' | 'O', line }
    }
  }

  if (board.every(cell => cell !== null)) {
    return { winner: 'draw', line: null }
  }

  return { winner: null, line: null }
}

export default function Home() {
  const [board, setBoard] = useState<Board>(Array(9).fill(null))
  const [isPlayerTurn, setIsPlayerTurn] = useState(true)
  const [difficulty, setDifficulty] = useState<Difficulty>('MEDIUM')
  const [gameStatus, setGameStatus] = useState<GameStatus>('ongoing')
  const [commentary, setCommentary] = useState<string>('Welcome! Click any cell to start.')
  const [isAiThinking, setIsAiThinking] = useState(false)
  const [winningLine, setWinningLine] = useState<number[] | null>(null)
  const [stats, setStats] = useState<GameStats>({
    playerWins: 0,
    aiWins: 0,
    draws: 0,
    currentStreak: 0,
    streakType: null
  })
  const [playerGoesFirst, setPlayerGoesFirst] = useState(true)
  const [useSampleData, setUseSampleData] = useState(false)
  const [sampleMoveIndex, setSampleMoveIndex] = useState(0)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Sample game sequence for demo
  const sampleMoves = [
    { player: 4, ai: 0, commentary: "Taking the corner - a classic opening strategy!" },
    { player: 1, ai: 8, commentary: "Setting up a potential diagonal threat." },
    { player: 2, ai: 6, commentary: "Blocking your winning line! Nice try though." },
    { player: 3, ai: 5, commentary: "Creating multiple winning opportunities..." }
  ]

  // Load sample data when toggle is ON
  useEffect(() => {
    if (useSampleData) {
      setStats({
        playerWins: 12,
        aiWins: 8,
        draws: 5,
        currentStreak: 3,
        streakType: 'player'
      })
      setDifficulty('UNBEATABLE')
      setCommentary("Sample game in progress. The AI is analyzing the board...")

      // Simulate a game in progress
      const newBoard: Board = Array(9).fill(null)
      newBoard[4] = 'X'  // Player center
      newBoard[0] = 'O'  // AI corner
      newBoard[1] = 'X'  // Player
      newBoard[8] = 'O'  // AI
      setBoard(newBoard)
      setIsPlayerTurn(true)
      setGameStatus('ongoing')
    } else {
      resetGame()
      setStats({
        playerWins: 0,
        aiWins: 0,
        draws: 0,
        currentStreak: 0,
        streakType: null
      })
    }
  }, [useSampleData])

  const makeAIMove = async (currentBoard: Board) => {
    setIsAiThinking(true)
    setActiveAgentId(AGENT_ID)

    try {
      const message = JSON.stringify({
        difficulty,
        board: currentBoard,
        playerSymbol: 'X',
        aiSymbol: 'O'
      })

      const result = await callAIAgent(message, AGENT_ID)

      if (result.success && result.response?.result) {
        const aiResponse = result.response.result as AIResponse
        const move = aiResponse?.move ?? -1
        const aiCommentary = aiResponse?.commentary ?? 'I made my move!'
        const status = aiResponse?.gameStatus ?? 'ongoing'

        // Validate move
        if (move >= 0 && move <= 8 && currentBoard[move] === null) {
          const newBoard = [...currentBoard]
          newBoard[move] = 'O'
          setBoard(newBoard)
          setCommentary(aiCommentary)

          // Check for winner after AI move
          const gameResult = checkWinner(newBoard)
          if (gameResult.winner) {
            handleGameEnd(gameResult.winner, gameResult.line)
          } else {
            setIsPlayerTurn(true)
          }
        } else {
          setCommentary('AI made an invalid move. Your turn!')
          setIsPlayerTurn(true)
        }
      } else {
        setCommentary('AI encountered an error. Your turn!')
        setIsPlayerTurn(true)
      }
    } catch (error) {
      setCommentary('Failed to get AI response. Your turn!')
      setIsPlayerTurn(true)
    } finally {
      setIsAiThinking(false)
      setActiveAgentId(null)
    }
  }

  const handleCellClick = (index: number) => {
    if (useSampleData) {
      // Demo mode: show next sample move
      if (sampleMoveIndex < sampleMoves.length) {
        const move = sampleMoves[sampleMoveIndex]
        const newBoard = [...board]

        if (newBoard[index] === null) {
          newBoard[index] = 'X'
          setBoard(newBoard)
          setIsPlayerTurn(false)

          setTimeout(() => {
            if (move.ai !== undefined && newBoard[move.ai] === null) {
              newBoard[move.ai] = 'O'
              setBoard(newBoard)
              setCommentary(move.commentary)
              setIsPlayerTurn(true)
              setSampleMoveIndex(prev => prev + 1)
            }
          }, 800)
        }
      }
      return
    }

    // Normal game logic
    if (!isPlayerTurn || isAiThinking || gameStatus !== 'ongoing' || board[index] !== null) {
      return
    }

    const newBoard = [...board]
    newBoard[index] = 'X'
    setBoard(newBoard)
    setIsPlayerTurn(false)
    setCommentary('Thinking...')

    // Check for winner after player move
    const gameResult = checkWinner(newBoard)
    if (gameResult.winner) {
      handleGameEnd(gameResult.winner, gameResult.line)
    } else {
      // AI's turn
      makeAIMove(newBoard)
    }
  }

  const handleGameEnd = (winner: 'X' | 'O' | 'draw', line: number[] | null) => {
    setWinningLine(line)

    if (winner === 'X') {
      setGameStatus('player_wins')
      setCommentary('Congratulations! You won!')
      setStats(prev => ({
        ...prev,
        playerWins: prev.playerWins + 1,
        currentStreak: prev.streakType === 'player' ? prev.currentStreak + 1 : 1,
        streakType: 'player'
      }))
    } else if (winner === 'O') {
      setGameStatus('ai_wins')
      setCommentary('I win this round! Want a rematch?')
      setStats(prev => ({
        ...prev,
        aiWins: prev.aiWins + 1,
        currentStreak: prev.streakType === 'ai' ? prev.currentStreak + 1 : 1,
        streakType: 'ai'
      }))
    } else {
      setGameStatus('draw')
      setCommentary("It's a draw! Well played!")
      setStats(prev => ({
        ...prev,
        draws: prev.draws + 1,
        currentStreak: 0,
        streakType: null
      }))
    }

    setIsPlayerTurn(false)
  }

  const resetGame = () => {
    setBoard(Array(9).fill(null))
    setGameStatus('ongoing')
    setWinningLine(null)
    setCommentary('New game! Click any cell to start.')
    setSampleMoveIndex(0)

    if (playerGoesFirst) {
      setIsPlayerTurn(true)
    } else {
      setIsPlayerTurn(false)
      // AI goes first
      setTimeout(() => {
        makeAIMove(Array(9).fill(null))
      }, 500)
    }
  }

  const getCellClasses = (index: number) => {
    const baseClasses = 'aspect-square flex items-center justify-center text-5xl font-bold transition-all duration-300 rounded-lg'
    const isWinningCell = winningLine?.includes(index)
    const hasValue = board[index] !== null
    const isClickable = isPlayerTurn && !isAiThinking && gameStatus === 'ongoing' && board[index] === null

    let classes = baseClasses

    if (isWinningCell) {
      classes += ' bg-emerald-500/30 scale-105 shadow-lg shadow-emerald-500/50'
    } else if (hasValue) {
      classes += ' bg-card/80'
    } else {
      classes += ' bg-card/50'
    }

    if (isClickable) {
      classes += ' hover:bg-emerald-500/20 hover:scale-105 cursor-pointer border-2 border-transparent hover:border-emerald-500/50'
    } else if (!hasValue && gameStatus === 'ongoing') {
      classes += ' opacity-50'
    }

    return classes
  }

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Header with Sample Data Toggle */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-emerald-400 to-emerald-600 bg-clip-text text-transparent">
              AI Tic-Tac-Toe
            </h1>
            <p className="text-muted-foreground mt-1">Challenge the AI at your chosen difficulty</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">Sample Data</span>
            <button
              onClick={() => setUseSampleData(!useSampleData)}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                useSampleData ? 'bg-emerald-500' : 'bg-secondary'
              }`}
            >
              <div
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                  useSampleData ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column - Game Controls & Stats */}
          <div className="space-y-6">
            {/* Difficulty Selection */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-lg">Difficulty Level</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(['BEGINNER', 'MEDIUM', 'UNBEATABLE'] as Difficulty[]).map((level) => (
                  <Button
                    key={level}
                    onClick={() => setDifficulty(level)}
                    disabled={gameStatus === 'ongoing' && board.some(cell => cell !== null)}
                    className={`w-full justify-start ${
                      difficulty === level
                        ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                        : 'bg-secondary hover:bg-secondary/80 text-foreground'
                    }`}
                  >
                    {level}
                    {difficulty === level && <Badge className="ml-auto bg-emerald-700">Active</Badge>}
                  </Button>
                ))}
                <p className="text-xs text-muted-foreground mt-3">
                  Change difficulty between games only
                </p>
              </CardContent>
            </Card>

            {/* Score Tracking */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-lg">Score Board</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Your Wins</span>
                  <Badge className="bg-emerald-500 text-white text-lg px-3 py-1">
                    {stats.playerWins}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">AI Wins</span>
                  <Badge className="bg-red-500 text-white text-lg px-3 py-1">
                    {stats.aiWins}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Draws</span>
                  <Badge className="bg-secondary text-foreground text-lg px-3 py-1">
                    {stats.draws}
                  </Badge>
                </div>
                {stats.currentStreak > 0 && (
                  <div className="mt-4 pt-4 border-t border-border">
                    <div className="text-center">
                      <p className="text-xs text-muted-foreground">Current Streak</p>
                      <p className="text-2xl font-bold text-emerald-500 mt-1">
                        {stats.currentStreak}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {stats.streakType === 'player' ? 'You are on fire!' : 'AI is dominating!'}
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Game Controls */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-lg">Game Controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  onClick={resetGame}
                  className="w-full bg-emerald-500 hover:bg-emerald-600 text-white"
                  disabled={isAiThinking}
                >
                  New Game
                </Button>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">You go first</span>
                  <button
                    onClick={() => setPlayerGoesFirst(!playerGoesFirst)}
                    disabled={gameStatus === 'ongoing' && board.some(cell => cell !== null)}
                    className={`relative w-12 h-6 rounded-full transition-colors ${
                      playerGoesFirst ? 'bg-emerald-500' : 'bg-secondary'
                    } disabled:opacity-50`}
                  >
                    <div
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                        playerGoesFirst ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Center Column - Game Board */}
          <div className="space-y-6">
            <Card className="bg-card border-border">
              <CardContent className="p-6">
                {/* Turn Indicator */}
                <div className="text-center mb-6">
                  {gameStatus === 'ongoing' && (
                    <div className="flex items-center justify-center gap-2">
                      {isAiThinking ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
                          <span className="text-lg font-semibold text-emerald-500">AI is thinking...</span>
                        </>
                      ) : isPlayerTurn ? (
                        <>
                          <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                          <span className="text-lg font-semibold text-emerald-500">Your Turn (X)</span>
                        </>
                      ) : (
                        <>
                          <div className="w-3 h-3 rounded-full bg-blue-500 animate-pulse" />
                          <span className="text-lg font-semibold text-blue-500">AI Turn (O)</span>
                        </>
                      )}
                    </div>
                  )}
                  {gameStatus === 'player_wins' && (
                    <span className="text-2xl font-bold text-emerald-500">You Win!</span>
                  )}
                  {gameStatus === 'ai_wins' && (
                    <span className="text-2xl font-bold text-red-500">AI Wins!</span>
                  )}
                  {gameStatus === 'draw' && (
                    <span className="text-2xl font-bold text-yellow-500">Draw!</span>
                  )}
                </div>

                {/* Game Board */}
                <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                  {board.map((cell, index) => (
                    <button
                      key={index}
                      onClick={() => handleCellClick(index)}
                      className={getCellClasses(index)}
                      disabled={!isPlayerTurn || isAiThinking || gameStatus !== 'ongoing' || cell !== null}
                    >
                      {cell === 'X' && (
                        <span className="text-emerald-500 animate-in zoom-in-50 duration-300">X</span>
                      )}
                      {cell === 'O' && (
                        <span className="text-blue-500 animate-in zoom-in-50 duration-300">O</span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Game Legend */}
                <div className="flex justify-center gap-6 mt-6">
                  <div className="flex items-center gap-2">
                    <span className="text-3xl font-bold text-emerald-500">X</span>
                    <span className="text-sm text-muted-foreground">You</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-3xl font-bold text-blue-500">O</span>
                    <span className="text-sm text-muted-foreground">AI</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Commentary & Agent Info */}
          <div className="space-y-6">
            {/* AI Commentary */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-lg">AI Commentary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="bg-secondary/50 rounded-lg p-4 min-h-[120px]">
                  <p className="text-sm leading-relaxed">{commentary}</p>
                </div>
              </CardContent>
            </Card>

            {/* Agent Information */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-lg">AI Agent</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full mt-1.5 ${activeAgentId === AGENT_ID ? 'bg-emerald-500 animate-pulse' : 'bg-secondary'}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">Tic-Tac-Toe AI</p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      {AGENT_ID}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Strategic game AI with adaptive difficulty
                    </p>
                    {activeAgentId === AGENT_ID && (
                      <Badge className="mt-2 bg-emerald-500 text-white text-xs">
                        Active
                      </Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* How to Play */}
            <Card className="bg-card border-border">
              <CardHeader>
                <CardTitle className="text-lg">How to Play</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex gap-2">
                    <span className="text-emerald-500">•</span>
                    <span>Click any empty cell to place your X</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-emerald-500">•</span>
                    <span>Get 3 in a row to win (horizontal, vertical, or diagonal)</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-emerald-500">•</span>
                    <span>Choose difficulty before starting a new game</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="text-emerald-500">•</span>
                    <span>Toggle 'You go first' to let AI start</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
