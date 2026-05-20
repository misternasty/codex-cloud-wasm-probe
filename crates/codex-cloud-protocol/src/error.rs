use std::fmt;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum ProtocolError {
    MissingTaskId,
    InvalidJson,
    InvalidPathArgument,
    UnsupportedShape,
}

impl fmt::Display for ProtocolError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::MissingTaskId => write!(f, "response does not contain a task id"),
            Self::InvalidJson => write!(f, "input is not valid JSON"),
            Self::InvalidPathArgument => write!(f, "path argument is invalid"),
            Self::UnsupportedShape => {
                write!(f, "JSON shape is not supported by this protocol probe")
            }
        }
    }
}

impl std::error::Error for ProtocolError {}

pub type Result<T> = std::result::Result<T, ProtocolError>;
