import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';

/** Placeholder panels while the project and saved layout load. Three columns, or one when narrow. */
export function WorkspaceSkeleton() {
  return (
    <SkeletonGroup className="flex min-h-0 flex-1 gap-1.5 bg-bg p-1.5">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={
            i === 1
              ? 'flex flex-[1.5] flex-col gap-3 rounded-panel border border-line bg-surface p-3'
              : 'flex flex-1 flex-col gap-3 rounded-panel border border-line bg-surface p-3 max-lg:hidden'
          }
        >
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="flex-1" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </SkeletonGroup>
  );
}
