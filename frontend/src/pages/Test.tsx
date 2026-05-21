import TypingTest, { type TypingResult } from '../components/TypingTest';

const Test = ({ onTestComplete }: { onTestComplete: (data: TypingResult) => void }) => {
  return (
    <div style={{ padding: '0 20px' }}>
      <h1 style={{ textAlign: 'center', fontSize: '3.2rem', marginBottom: '10px', color: '#10b981' }}>
        Typing Session
      </h1>
      <p style={{ textAlign: 'center', color: '#555', fontSize: '1.3rem', marginBottom: '40px' }}>
        Choose Practice or Test mode below
      </p>

      <TypingTest onTestComplete={onTestComplete} />
    </div>
  );
};

export default Test;
