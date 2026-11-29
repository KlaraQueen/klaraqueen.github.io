import styled from "styled-components";

export const SavePanel = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-content: center;
  justify-content: center;
  gap: 8px;
  padding: 12px;
  border-radius: 12px;
  background: #282220;
  color: #fff5e8;
  text-align: center;

  > p {
    flex-basis: 100%;
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.4;
  }
`;

export const SaveButton = styled.button`
  min-height: 40px;
  max-width: 100%;
  padding: 6px 12px;
  border: 1px solid #b38c68;
  border-radius: 8px;
  background: #3d3029;
  color: inherit;
  font: inherit;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid #fff5e8;
    outline-offset: 2px;
  }

  &:disabled {
    opacity: 0.6;
    cursor: wait;
  }
`;
