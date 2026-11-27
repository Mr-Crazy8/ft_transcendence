import React from 'react';
import FeedPage from './pages/FeedPage';
import PostDetailPage from './pages/PostDetailPage';
import CreatePostPage from './pages/CreatePostPage';
import ExplorePage from './pages/ExplorePage';
import InterviewPage from './pages/InterviewPage';
import PendingPage from './pages/PendingPage';
import SuccessPage from './pages/SuccessPage';
import NotFoundPage from './pages/NotFoundPage';


const routeMap: Record<string, React.ComponentType> = {
    '': FeedPage,
    post: PostDetailPage,
    create: CreatePostPage,
    explore: ExplorePage,
    interview: InterviewPage,
    'interview/pending' : PendingPage,
    'interview/success' : SuccessPage,
};


export default function Router() {
    const [path, setPath] = React.useState('');

    React.useEffect(() => {
        const handleHashChange = () => {
            const hash = window.location.hash.replace(/^#/, '') || '/';
            const key = hash.replace(/^\//, '');
            setPath(key);
        };
        handleHashChange();
        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, []);

    const segments = path.split('/').filter(Boolean);

    if (segments[0] === 'post' && segments.length === 2) {
        const postId = Number(segments[1]);
        if (Number.isInteger(postId) && postId > 0) {
            return React.createElement(PostDetailPage, { postId });
        }
    }

    const Component = routeMap[path] || NotFoundPage;

    return React.createElement(Component);
}


export function navigate(to: string) {
    window.location.hash = `#${to}`;
}


