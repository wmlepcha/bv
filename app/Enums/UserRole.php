<?php

namespace App\Enums;

enum UserRole: string
{
    case Student = 'student';
    case Recruiter = 'recruiter';
    case Employee = 'employee';
    case Admin = 'admin';
    case Teacher = 'teacher';
    case TrainingManager = 'training_manager';
    case RecruitmentManager = 'recruitment_manager';
    case SalesTeam = 'sales_team';
    case ProjectManager = 'project_manager';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /**
     * @return list<self>
     */
    public static function staffRoles(): array
    {
        return [
            self::Recruiter,
            self::Employee,
            self::Admin,
        ];
    }

    /**
     * Roles that run the placement flow and receive its updates.
     *
     * @return list<self>
     */
    public static function placementStaff(): array
    {
        return [self::Admin, self::RecruitmentManager];
    }

    public function isStaff(): bool
    {
        return in_array($this, self::staffRoles(), true);
    }
}
