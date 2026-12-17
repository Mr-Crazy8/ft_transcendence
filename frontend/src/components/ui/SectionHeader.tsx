type SectionHeaderProps = {
    title: string
}


export default function SectionHeader({ title }: SectionHeaderProps) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-3 border-b border-border-subtle">
            <h2 className="min-w-0 font-['Newsreader',Georgia,serif] text-xl sm:text-2xl font-normal tracking-tight text-text-primary">
                {title}
            </h2>
        </div>
    )
}