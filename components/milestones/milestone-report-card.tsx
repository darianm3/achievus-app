'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  TrendingUp, 
  TrendingDown, 
  AlertCircle, 
  CheckCircle2, 
  FileText, 
  Loader2,
  Calendar,
  Target,
  Brain
} from 'lucide-react';
import { format } from 'date-fns';

interface MilestoneReportCardProps {
  milestone: any;
  onReportGenerated?: () => void;
}

export function MilestoneReportCard({ milestone, onReportGenerated }: MilestoneReportCardProps) {
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const generateReport = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/ai/milestone-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          milestone_id: milestone.id,
          period: 'week'
        })
      });

      if (response.ok) {
        const data = await response.json();
        setReport(data);
        setShowReport(true);
        onReportGenerated?.();
      }
    } catch (error) {
      console.error('Error generating report:', error);
    } finally {
      setLoading(false);
    }
  };

  const daysRemaining = milestone.target_date 
    ? Math.ceil((new Date(milestone.target_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const progressPercentage = milestone.current_progress || milestone.milestone_progress?.[0]?.progress_percentage || 0;

  return (
    <>
      <Card className="hover:shadow-lg transition-shadow">
        <CardHeader>
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <CardTitle className="text-xl">{milestone.goal_text}</CardTitle>
              <CardDescription className="mt-2">
                {milestone.motivation}
              </CardDescription>
            </div>
            <div className="text-right">
              {milestone.target_date && (
                <div className="flex items-center gap-1 text-sm text-gray-500 mb-2">
                  <Calendar className="w-4 h-4" />
                  {format(new Date(milestone.target_date), 'MMM d, yyyy')}
                </div>
              )}
              {milestone.category && (
                <Badge variant="secondary">
                  {milestone.category}
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Progress Bar */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span>Overall Progress</span>
              <span className="font-semibold">{Math.round(progressPercentage)}%</span>
            </div>
            <Progress value={progressPercentage} className="h-3" />
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-2">
              {daysRemaining !== null && daysRemaining > 0 ? (
                <>
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="text-sm font-medium">{daysRemaining} days</p>
                    <p className="text-xs text-gray-500">remaining</p>
                  </div>
                </>
              ) : (
                <>
                  <Target className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="text-sm font-medium">No deadline</p>
                    <p className="text-xs text-gray-500">Take your time</p>
                  </div>
                </>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              {milestone.trend === 'improving' ? (
                <>
                  <TrendingUp className="w-4 h-4 text-green-500" />
                  <div>
                    <p className="text-sm font-medium text-green-600">Improving</p>
                    <p className="text-xs text-gray-500">Great progress!</p>
                  </div>
                </>
              ) : milestone.trend === 'declining' ? (
                <>
                  <TrendingDown className="w-4 h-4 text-red-500" />
                  <div>
                    <p className="text-sm font-medium text-red-600">Declining</p>
                    <p className="text-xs text-gray-500">Needs attention</p>
                  </div>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-yellow-500" />
                  <div>
                    <p className="text-sm font-medium text-yellow-600">Stable</p>
                    <p className="text-xs text-gray-500">Maintain pace</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Supporting Goals Summary */}
          {milestone.child_connections && milestone.child_connections.length > 0 && (
            <div className="border-t pt-3">
              <p className="text-sm font-medium mb-2">Supporting Goals</p>
              <div className="flex flex-wrap gap-2">
                {milestone.child_connections.slice(0, 3).map((conn: any) => (
                  <Badge key={conn.id} variant="outline" className="text-xs">
                    {conn.child_goal?.goal_text}
                  </Badge>
                ))}
                {milestone.child_connections.length > 3 && (
                  <Badge variant="outline" className="text-xs">
                    +{milestone.child_connections.length - 3} more
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Generate Report Button */}
          <Button
            onClick={generateReport}
            disabled={loading}
            className="w-full"
            variant={showReport ? "outline" : "default"}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Generating AI Analysis...
              </>
            ) : showReport ? (
              <>
                <Brain className="w-4 h-4 mr-2" />
                Refresh Analysis
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 mr-2" />
                Generate AI Analysis
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* AI Report Modal/Expansion */}
      {showReport && report && (
        <Card className="mt-4 border-blue-200 bg-gradient-to-br from-blue-50 to-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-blue-600" />
              AI Analysis Report
            </CardTitle>
            <CardDescription>
              Generated {format(new Date(report.generated_at), 'PPp')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Metrics Summary */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold">
                  {report.metrics.on_track ? (
                    <span className="text-green-600">ON TRACK</span>
                  ) : (
                    <span className="text-red-600">BEHIND</span>
                  )}
                </p>
                <p className="text-xs text-gray-500">Status</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold">
                  {report.metrics.average_daily_progress.toFixed(1)}%
                </p>
                <p className="text-xs text-gray-500">Daily Avg</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold">
                  {report.metrics.required_daily_progress.toFixed(1)}%
                </p>
                <p className="text-xs text-gray-500">Required</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold">
                  {report.metrics.active_goals}/{report.metrics.connected_goals}
                </p>
                <p className="text-xs text-gray-500">Active Goals</p>
              </div>
            </div>

            {/* AI Assessment */}
            <div className="space-y-3">
              <div className="bg-white rounded-lg p-4">
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                  Progress Assessment
                </h4>
                <p className="text-sm text-gray-700">{report.analysis.assessment}</p>
              </div>

              <div className="bg-white rounded-lg p-4">
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-orange-600" />
                  Key Bottlenecks
                </h4>
                <p className="text-sm text-gray-700">{report.analysis.bottlenecks}</p>
              </div>

              <div className="bg-white rounded-lg p-4">
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <Target className="w-4 h-4 text-green-600" />
                  Recommendations
                </h4>
                <p className="text-sm text-gray-700">{report.analysis.recommendations}</p>
              </div>

              <div className="bg-gradient-to-r from-purple-100 to-pink-100 rounded-lg p-4">
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-purple-600" />
                  Motivation
                </h4>
                <p className="text-sm text-gray-800 font-medium">{report.analysis.motivation}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}