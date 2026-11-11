import { cn } from '@/lib/utils';
import { ProjectCard } from '@marketing/components/projects/project-card';
import type { ProjectsPagePostCard } from '@marketing/types/projects-page';

type ProjectsMasonryGridProps = {
    posts: ProjectsPagePostCard[];
};

export function ProjectsMasonryGrid({ posts }: ProjectsMasonryGridProps) {
    if (posts.length === 0) {
        return (
            <p className="text-center text-muted-foreground">
                No articles published yet. Check back soon.
            </p>
        );
    }

    return (
        <div className="grid grid-flow-dense grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 lg:grid-cols-3 lg:gap-6">
            {posts.map((post, index) => (
                <div
                    key={post.slug}
                    className={cn(
                        'h-full',
                        post.cardLayout === 'wide' && 'md:col-span-2',
                    )}
                >
                    <ProjectCard post={post} index={index} />
                </div>
            ))}
        </div>
    );
}
