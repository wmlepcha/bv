import TestScoresPage from '@app/components/test-scores-page';
import type { TestScoresProps } from '@app/components/test-scores-page';

export default function TeacherTestScores(props: TestScoresProps) {
    return <TestScoresPage {...props} />;
}

TeacherTestScores.layout = {
    breadcrumbs: [{ title: 'Test scores', href: '/teacher/test-scores' }],
};
