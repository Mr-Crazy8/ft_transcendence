import { nexusNavLinks } from "./navLinks";


export default function NexusHeader() {
    return (
        <header className="w-full border-b border-border-subtle bg-bg-surface/90 backdrop-blur-sm sticky top-0 z-50">
            <div className="max-w-7xl mx-auto px-6 md:px-12 h-20 flex items-center justify-between">
                <a href="#/"
                className="text-xl font-bold tracking-tight text-text-primary hover:opacity-90 transition-opacity">
                    NexusLink
                </a>
                <nav aria-label="Main navigation" className="hidden md:flex items-center gap-8">
                    {nexusNavLinks.map((label) => (
                        <a 
                            key={label}
                            href="#"
                            className="text-sm font-medium text-text-secondary hover:text-text-primary transition-colors">
                            {label}
                            </a>
                    ))}
                </nav>
            </div>
        </header>
    )
}