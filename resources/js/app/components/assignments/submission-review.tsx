import StaffSubmissionReview from '@app/components/assignments/staff-submission-review';
import StudentResultsReview from '@app/components/assignments/student-results-review';
import type {
    AssignmentData,
    AssignmentSubmissionData,
} from '@app/types/assignments';

type Props = {
    assignment: AssignmentData;
    submission: AssignmentSubmissionData;
    portal?: 'student' | 'teacher' | 'training-manager';
};

export default function SubmissionReview({
    assignment,
    submission,
    portal = 'student',
}: Props) {
    if (portal === 'student') {
        return (
            <StudentResultsReview
                assignment={assignment}
                submission={submission}
            />
        );
    }

    return (
        <StaffSubmissionReview
            assignment={assignment}
            submission={submission}
            portal={portal}
        />
    );
}
