"""Base class for all OKR validation subagents."""

from abc import ABC, abstractmethod
from typing import Dict, Any, TypeVar, Generic, Type
from pydantic import BaseModel
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import PydanticOutputParser
from app.config import config
from app.utils.logger import logger

T = TypeVar('T', bound=BaseModel)


class BaseSubagent(ABC, Generic[T]):
    """Base class for all OKR validation subagents.
    
    This provides a common interface for all subagents in the validation pipeline.
    Each subagent:
    - Has a system prompt (global + specific)
    - Has a human prompt template
    - Returns structured JSON output via Pydantic
    - Follows strict execution discipline
    """
    
    # Default max tokens for output - subclasses can override
    DEFAULT_MAX_TOKENS = 1500
    
    def __init__(self, output_schema: Type[T], max_tokens: int = None):
        """Initialize the subagent.
        
        Args:
            output_schema: The Pydantic model class for structured output
            max_tokens: Maximum tokens for output (default: 1500)
        """
        self.output_schema = output_schema
        self.max_tokens = max_tokens or self.DEFAULT_MAX_TOKENS
        self.parser = PydanticOutputParser(pydantic_object=output_schema)
        self.model = self._get_model()
        self._prompt: ChatPromptTemplate | None = None
    
    def _get_model(self) -> ChatOpenAI:
        """Get configured ChatOpenAI model with low temperature for consistency."""
        return ChatOpenAI(
            openai_api_key=config.openai_api_key,
            model=config.model,
            temperature=0.1,  # Low temperature for consistent validation
            max_tokens=self.max_tokens
        )
    
    @property
    @abstractmethod
    def system_prompt(self) -> str:
        """Return the complete system prompt for this subagent.
        
        Should include both global system prompt and subagent-specific developer prompt.
        """
        pass
    
    @property
    @abstractmethod
    def human_prompt_template(self) -> str:
        """Return the human prompt template for this subagent.
        
        Should include placeholders for input data and format instructions.
        """
        pass
    
    @abstractmethod
    def prepare_input(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Prepare input variables for the prompt template.
        
        Args:
            context: The pipeline context with previous subagent outputs
            
        Returns:
            Dictionary of template variables
        """
        pass
    
    @property
    def prompt(self) -> ChatPromptTemplate:
        """Get or create the prompt template."""
        if self._prompt is None:
            self._prompt = ChatPromptTemplate.from_messages([
                ("system", self.system_prompt),
                ("human", self.human_prompt_template)
            ])
        return self._prompt
    
    async def invoke(self, context: Dict[str, Any]) -> T:
        """Invoke the subagent and return parsed output.
        
        Args:
            context: The pipeline context containing raw input and previous outputs
            
        Returns:
            Parsed output as the specified Pydantic model
            
        Raises:
            Exception: If invocation fails
        """
        chain = self.prompt | self.model | self.parser
        
        input_vars = self.prepare_input(context)
        input_vars["format_instructions"] = self.parser.get_format_instructions()
        
        try:
            logger.info(f"[{self.__class__.__name__}] Invoking subagent...")
            result = await chain.ainvoke(input_vars)
            logger.info(f"[{self.__class__.__name__}] Successfully completed")
            return result
        except Exception as e:
            logger.error(f"[{self.__class__.__name__}] Error during invocation", exc_info=e)
            raise
    
    def __repr__(self) -> str:
        return f"<{self.__class__.__name__}(output_schema={self.output_schema.__name__})>"

