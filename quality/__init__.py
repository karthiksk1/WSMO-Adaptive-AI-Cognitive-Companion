"""Quality layer: confidence scoring, hallucination detection, LLM-as-judge."""
from quality.evaluator import evaluate_response

__all__ = ["evaluate_response"]
