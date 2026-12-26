import type { ComponentProps } from 'react';
import LessonPlanPage from '@app/components/lesson-plan-page';

export default function TeacherLessonPlan(
    props: ComponentProps<typeof LessonPlanPage>,
) {
    return <LessonPlanPage {...props} />;
}

TeacherLessonPlan.layout = {
    breadcrumbs: [{ title: 'Lesson plan', href: '/teacher/lesson-plan' }],
};
