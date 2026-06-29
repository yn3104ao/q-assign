import { useState, useEffect } from 'react'
import {
  LayoutDashboard,
  Grid3X3,
  CalendarRange,
  FileDiff,
  Play,
  Sun,
  Moon,
  AlertTriangle,
  Settings,
  HelpCircle,
  Database,
  Loader2,
  RefreshCw
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MatrixGrid } from '@/presentation/MatrixGrid'
import {
  useAssignmentStore,
  selectTotalCost,
  selectAIConfidenceScore,
  selectAlerts
} from '@/usecases/store'

type TabType = 'dashboard' | 'matrix' | 'roadmap' | 'diff'

function App() {
  const [activeTab, setActiveTab] = useState<TabType>('matrix')
  const [isDarkMode, setIsDarkMode] = useState(true)

  // Zustand Store からの状態取得
  const {
    baselineData,
    currentData,
    isSolving,
    loadMockData,
    solveOptimization,
    resetStore
  } = useAssignmentStore()

  const [currentScenario, setCurrentScenario] = useState<'A' | 'B'>('A')

  // ダークモードの切り替え適用
  useEffect(() => {
    const root = window.document.documentElement
    if (isDarkMode) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [isDarkMode])

  // アプリ起動時に初期データをロードする
  useEffect(() => {
    loadMockData()
  }, [loadMockData])

  // 最適化実行シミュレーションのハンドラ
  const handleSolve = async () => {
    await solveOptimization()
    setCurrentScenario('B') // 最適化実行後は自動でScenario B (最適解) へ
    setActiveTab('diff')    // 自動で差分比較画面へ切り替え
  }

  // 表示対象のデータ選択 (Scenario A = baselineData, Scenario B = currentData)
  const activeData = currentScenario === 'A' ? baselineData : currentData

  // ビジネスロジック数値の算出 (プレビュー表示用)
  const totalCost = selectTotalCost(activeData)
  const confidenceScore = selectAIConfidenceScore(activeData)
  const alerts = selectAlerts(activeData)

  // 金額のフォーマッター (QoE要件: ¥120,960,000 形式)
  const formatCurrency = (value: number) => {
    return `¥${value.toLocaleString()}`
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground transition-colors duration-200">
      {/* 左側サイドバーナビゲーション */}
      <aside className="w-64 border-r border-border bg-card flex flex-col justify-between select-none">
        {/* 上部: ロゴとメインナビゲーション */}
        <div>
          {/* ロゴ */}
          <div className="h-16 flex items-center px-6 border-b border-border gap-2">
            <Database className="h-6 w-6 text-primary" />
            <span className="font-semibold text-lg tracking-tight">Q-Assign</span>
            <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded font-mono">
              WASM-v0.1
            </span>
          </div>

          {/* メニュー項目 */}
          <nav className="p-4 space-y-1">
            <button
              onClick={() => setActiveTab('matrix')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150 ${
                activeTab === 'matrix'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'hover:bg-accent hover:text-accent-foreground text-muted-foreground'
              }`}
            >
              <Grid3X3 className="h-4 w-4" />
              <span>アサイン調整 (大域)</span>
            </button>

            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150 ${
                activeTab === 'dashboard'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'hover:bg-accent hover:text-accent-foreground text-muted-foreground'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>KPIダッシュボード</span>
            </button>

            <button
              onClick={() => setActiveTab('roadmap')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150 ${
                activeTab === 'roadmap'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'hover:bg-accent hover:text-accent-foreground text-muted-foreground'
              }`}
            >
              <CalendarRange className="h-4 w-4" />
              <span>年間計画 (超大域)</span>
            </button>

            <button
              onClick={() => setActiveTab('diff')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150 ${
                activeTab === 'diff'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'hover:bg-accent hover:text-accent-foreground text-muted-foreground'
              }`}
            >
              <FileDiff className="h-4 w-4" />
              <span>シナリオ比較 (Diff)</span>
            </button>
          </nav>
        </div>

        {/* 下部: アクション、テーマ切り替え、ヘルプ */}
        <div className="p-4 border-t border-border space-y-4 bg-muted/30">
          {/* 最適化エンジン実行セクション */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>ソルバー連携状態</span>
              <span className="flex items-center gap-1 text-green-500 font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                Ready
              </span>
            </div>

            <Button
              className="w-full flex items-center justify-center gap-2"
              disabled={isSolving || !currentData}
              onClick={handleSolve}
            >
              {isSolving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>アニーリング中...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>最適化を実行 (WASM)</span>
                </>
              )}
            </Button>
          </div>

          {/* 各種ユーティリティ */}
          <div className="flex items-center justify-between pt-2 border-t border-border/50 text-muted-foreground">
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 hover:bg-accent hover:text-accent-foreground rounded-md transition-colors"
              title={isDarkMode ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
            >
              {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={resetStore}
              className="p-2 hover:bg-accent hover:text-accent-foreground rounded-md transition-colors"
              title="ストアのリセット"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button className="p-2 hover:bg-accent hover:text-accent-foreground rounded-md transition-colors" title="設定">
              <Settings className="h-4 w-4" />
            </button>
            <button className="p-2 hover:bg-accent hover:text-accent-foreground rounded-md transition-colors" title="ヘルプ">
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* 右側メインコンテンツエリア */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-background">
        {/* ヘッダーエリア */}
        <header className="h-16 border-b border-border px-6 flex items-center justify-between bg-card select-none">
          <div className="flex items-center gap-4">
            <h1 className="text-base font-semibold tracking-tight">
              {activeTab === 'matrix' && 'アサイン調整マトリックス'}
              {activeTab === 'dashboard' && 'KPIダッシュボード'}
              {activeTab === 'roadmap' && '年間ロードマップ (特別条項計画)'}
              {activeTab === 'diff' && 'シナリオアサイン比較'}
            </h1>

            {/* シナリオセレクタ (トグル) */}
            <div className="flex bg-muted p-0.5 rounded-md border border-border text-xs">
              <button
                disabled={!baselineData}
                onClick={() => setCurrentScenario('A')}
                className={`px-3 py-1 rounded transition-all ${
                  currentScenario === 'A'
                    ? 'bg-card text-foreground font-medium shadow-sm'
                    : 'text-muted-foreground hover:text-foreground disabled:opacity-50'
                }`}
              >
                Scenario A (確定前)
              </button>
              <button
                disabled={!currentData}
                onClick={() => setCurrentScenario('B')}
                className={`px-3 py-1 rounded transition-all ${
                  currentScenario === 'B'
                    ? 'bg-card text-foreground font-medium shadow-sm'
                    : 'text-muted-foreground hover:text-foreground disabled:opacity-50'
                }`}
              >
                Scenario B (最適解)
              </button>
            </div>
          </div>

          {/* ヘッダー右側: クイックKPIステータス */}
          <div className="flex items-center gap-6 text-sm">
            <div className="flex flex-col text-right">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">AI自信度スコア</span>
              <span className="font-semibold text-primary">
                {activeData ? `${confidenceScore}%` : '-- %'}
              </span>
            </div>
            <div className="h-8 w-px bg-border" />
            <div className="flex flex-col text-right">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">総アサインコスト</span>
              <span className="font-semibold">
                {activeData ? formatCurrency(totalCost) : '¥ --'}
              </span>
            </div>
            <div className="h-8 w-px bg-border" />
            <div className={`flex flex-col text-right ${alerts.length > 0 ? 'text-red-500' : 'text-green-500'}`}>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">アラート件数</span>
              <span className="font-semibold flex items-center gap-1 justify-end">
                <AlertTriangle className="h-4 w-4" />
                <span>{activeData ? `${alerts.length} 件` : '0 件'}</span>
              </span>
            </div>
          </div>
        </header>

        {/* コンテンツエリア (スクロール可能) */}
        <div className="flex-1 overflow-auto p-6 bg-muted/20">
          {/* データ未ロード時の警告 */}
          {!activeData ? (
            <div className="p-6 bg-card rounded-lg border border-border shadow-sm flex flex-col items-center justify-center text-center h-full min-h-[400px]">
              <Database className="h-12 w-12 text-muted-foreground/60 mb-4" />
              <h3 className="text-lg font-medium mb-1">データがロードされていません</h3>
              <p className="text-sm text-muted-foreground max-w-md mb-4">
                アサイン調整を開始するには、初期データをロードしてください。
              </p>
              <Button onClick={loadMockData}>初期データをロード</Button>
            </div>
          ) : (
            <>
              {/* マトリックス表プレースホルダー */}
              {activeTab === 'matrix' && (
                <div className="h-full flex flex-col gap-4">
                  {/* アラートサマリー表示 */}
                  {alerts.length > 0 && (
                    <div className="bg-red-500/10 border border-red-500/30 text-red-500 text-xs p-3 rounded-md space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>制約違反アラートが発生しています:</span>
                      </div>
                      <ul className="list-disc pl-5 space-y-0.5">
                        {alerts.map((alert, i) => (
                          <li key={i}>{alert}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex-1 min-h-[400px] bg-card rounded-lg border border-border shadow-sm overflow-hidden">
                    <MatrixGrid data={activeData} editable={currentScenario === 'B'} />
                  </div>
                </div>
              )}

              {/* ダッシュボードプレースホルダー */}
              {activeTab === 'dashboard' && (
                <div className="h-full flex flex-col gap-4">
                  <div className="p-6 bg-card rounded-lg border border-border shadow-sm flex flex-col items-center justify-center text-center h-full min-h-[400px]">
                    <LayoutDashboard className="h-12 w-12 text-muted-foreground/60 mb-4" />
                    <h3 className="text-lg font-medium mb-1">KPIダッシュボード</h3>
                    <p className="text-sm text-muted-foreground max-w-md mb-4">
                      現在の総コスト: <strong className="text-primary">{formatCurrency(totalCost)}</strong>、
                      AI自信度: <strong>{confidenceScore}%</strong>。<br />
                      Rechartsを統合して、総コストやリソース比率（自社 vs 外注）をグラフィカルに可視化します。
                    </p>
                    <Button variant="outline">詳細を確認</Button>
                  </div>
                </div>
              )}

              {/* 年間ロードマッププレースホルダー */}
              {activeTab === 'roadmap' && (
                <div className="h-full flex flex-col gap-4">
                  <div className="p-6 bg-card rounded-lg border border-border shadow-sm flex flex-col items-center justify-center text-center h-full min-h-[400px]">
                    <CalendarRange className="h-12 w-12 text-muted-foreground/60 mb-4" />
                    <h3 className="text-lg font-medium mb-1">年間ロードマップ (超大域モデル)</h3>
                    <p className="text-sm text-muted-foreground max-w-md mb-4">
                      12ヶ月先までの需要予測と、各メンバーが保有する「特別条項適用カード（年5回まで、残業上限の拡張）」の割り当てをマクロに管理・最適化する画面です。
                    </p>
                    <Button variant="outline">超大域最適化を実行</Button>
                  </div>
                </div>
              )}

              {/* シナリオ比較プレースホルダー */}
              {activeTab === 'diff' && (
                <div className="h-full flex flex-col gap-4">
                  <div className="p-6 bg-card rounded-lg border border-border shadow-sm flex flex-col items-center justify-center text-center h-full min-h-[400px]">
                    <FileDiff className="h-12 w-12 text-muted-foreground/60 mb-4" />
                    <h3 className="text-lg font-medium mb-1">シナリオ比較 (Diff Viewer)</h3>
                    <p className="text-sm text-muted-foreground max-w-md mb-4">
                      最適化実行前の Baseline (Scenario A: コスト {baselineData ? formatCurrency(selectTotalCost(baselineData)) : '¥--'}) と、
                      最適化後 (Scenario B: コスト {currentData ? formatCurrency(selectTotalCost(currentData)) : '¥--'}) のアサイン時間やコストの変動差分をハイライト表示する画面です。
                    </p>
                    <Button variant="outline" onClick={() => setCurrentScenario(currentScenario === 'A' ? 'B' : 'A')}>
                      シナリオ表示の切り替え (現在: Scenario {currentScenario})
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default App

