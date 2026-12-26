import TestScoresPage from '@app/components/test-scores-page';
import type { TestScoresProps } from '@app/components/test-scores-page';

export default function TrainingManagerTestScores(props: TestScoresProps) {
    return <TestScoresPage {...props} />;
}

TrainingManagerTestScores.layout = {
    breadcrumbs: [
        { title: 'Test scores', href: '/training-manager/test-scores' },
    ],
};
