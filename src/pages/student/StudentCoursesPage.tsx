import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { studentApi } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { AsyncView, PageHeader, ProgressBar } from '../../components/ui/PageParts';

export const StudentCoursesPage: React.FC = () => {
  const state = useApi(() => studentApi.courses());

  return (
    <div className="space-y-6">
      <PageHeader title="My Courses" description="Courses of the groups you belong to." />
      <AsyncView state={state}>
        {(courses) =>
          courses.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="No data yet"
              description="You are not enrolled in any group yet. Your teacher or administrator will add you to a group."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {courses.map((c) => (
                <Card key={c.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{c.title}</h2>
                      <p className="text-xs text-slate-500">{c.groupName} · {c.teacherName}</p>
                    </div>
                    <Badge variant="indigo">{c.levelTag}</Badge>
                  </div>
                  {c.description && <p className="text-sm text-slate-600 dark:text-slate-300">{c.description}</p>}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>{c.completedLessons} of {c.totalLessons} lessons completed</span>
                      <span>{c.progressPercent}%</span>
                    </div>
                    <ProgressBar percent={c.progressPercent} />
                  </div>
                  <Link to="/student/lessons">
                    <Button size="sm" variant="outline">Open lessons</Button>
                  </Link>
                </Card>
              ))}
            </div>
          )
        }
      </AsyncView>
    </div>
  );
};
