import styled from "styled-components";

export const SavePanel = styled.section`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 12px;
  border-radius: 12px;
  background: #282220;
  color: #fff5e8;

  > p {
    flex-basis: 100%;
    margin: 0;
  }
`;

export const SaveButton = styled.button`
  min-height: 40px;
  padding: 6px 12px;
  border: 1px solid #b38c68;
  border-radius: 8px;
  background: #3d3029;
  color: inherit;
  font: inherit;
  cursor: pointer;

  &:disabled {
    opacity: 0.6;
    cursor: wait;
  }
`;
